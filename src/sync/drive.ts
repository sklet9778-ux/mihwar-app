import { db } from '../db/db';
import { buildSnapshot, mergeRemote, type Conflict, type MergeResult } from './merge';

declare global { interface Window { google?: any } }
export interface DriveCfg { clientId: string; lastSyncAt?: number; remoteVersion?: string; remoteModifiedTime?: string }
export const getDrive = async (): Promise<DriveCfg | null> => (await db.table('settings').get('drive'))?.value ?? null;
export const saveDrive = (v: DriveCfg) => db.table('settings').put({ key: 'drive', value: v, updatedAt: Date.now() });
export const getConflicts = async (): Promise<Conflict[]> => (await db.table('settings').get('conflicts'))?.value ?? [];
export const setConflicts = (v: Conflict[]) => db.table('settings').put({ key: 'conflicts', value: v, updatedAt: Date.now() });

/** Merge new conflicts into the stored list, one per table+id (newest detection wins). */
export function dedupeConflicts(existing: Conflict[], incoming: Conflict[]): Conflict[] {
  const byKey = new Map(existing.map(c => [c.table + ':' + c.id, c]));
  for (const c of incoming) byKey.set(c.table + ':' + c.id, c);
  return [...byKey.values()];
}
const persistConflicts = async (incoming: Conflict[]) => {
  if (incoming.length) await setConflicts(dedupeConflicts(await getConflicts(), incoming));
};

export interface DriveFileMeta { id: string; modifiedTime?: string; version?: string }
/** Deterministic primary choice among same-name duplicates: newest modifiedTime, then id. */
export function sortDriveFiles(files: DriveFileMeta[]): DriveFileMeta[] {
  return [...files].sort((a, b) =>
    String(b.modifiedTime ?? '').localeCompare(String(a.modifiedTime ?? '')) || a.id.localeCompare(b.id));
}

const loadGsi = () => new Promise<void>((res, rej) => {
  if (window.google?.accounts) return res();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = () => res(); s.onerror = () => rej(new Error('offline')); document.head.appendChild(s);
});
const getToken = (clientId: string) => loadGsi().then(() => new Promise<string>((res, rej) => {
  const c = window.google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: 'https://www.googleapis.com/auth/drive.appdata',
    callback: (r: any) => (r.access_token ? res(r.access_token) : rej(new Error(r.error || 'auth'))), error_callback: (e: any) => rej(new Error(e?.type || 'auth')) });
  c.requestAccessToken({ prompt: '' });
}));
const ok = async (r: Response) => { if (!r.ok) throw new Error('drive ' + r.status); return r; };

export interface SyncResult extends MergeResult { duplicatesMerged: number }

let inFlight: Promise<SyncResult> | null = null;
/** Concurrent calls (double-tap) share one sync instead of racing each other. */
export function syncNow(): Promise<SyncResult> {
  if (!inFlight) inFlight = doSync().finally(() => { inFlight = null; });
  return inFlight;
}

async function doSync(): Promise<SyncResult> {
  const cfg = await getDrive(); if (!cfg?.clientId) throw new Error('clientId');
  const startedAt = Date.now();
  const H = { Authorization: 'Bearer ' + (await getToken(cfg.clientId)) };
  const q = encodeURIComponent("name='mihwar-sync.json' and trashed=false");
  const listFiles = async (): Promise<DriveFileMeta[]> => sortDriveFiles(
    (await (await ok(await fetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime,version)&pageSize=100`,
      { headers: H }))).json()).files ?? []);
  const download = async (id: string) =>
    (await ok(await fetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, { headers: H }))).json();
  const metaOf = async (id: string): Promise<DriveFileMeta> =>
    (await ok(await fetch(`https://www.googleapis.com/drive/v3/files/${id}?fields=id,modifiedTime,version`, { headers: H }))).json();

  const total: SyncResult = { added: 0, updated: 0, deleted: 0, rejected: 0, attachmentsAdded: 0, conflicts: [], duplicatesMerged: 0 };
  const absorb = (r: MergeResult) => {
    total.added += r.added; total.updated += r.updated; total.deleted += r.deleted;
    total.rejected += r.rejected; total.attachmentsAdded += r.attachmentsAdded;
    total.conflicts = dedupeConflicts(total.conflicts, r.conflicts);
  };

  // Read-modify-write with re-check: Drive has no conditional upload, so
  // re-read version/modifiedTime right before overwriting and re-merge if
  // another device wrote in between (bounded retries, then fail loudly
  // instead of clobbering). Residual race between re-check and PATCH is
  // narrowed to that window only.
  for (let attempt = 0; attempt < 3; attempt++) {
    const files = await listFiles();
    const [primary, ...duplicates] = files;
    if (primary) {
      absorb(await mergeRemote(await download(primary.id), cfg.lastSyncAt ?? 0));
      // Same-name duplicates (created by two devices racing) are merged too,
      // newest first so tombstones/newer edits win, never silently ignored.
      for (const dup of duplicates) {
        absorb(await mergeRemote(await download(dup.id), cfg.lastSyncAt ?? 0));
        total.duplicatesMerged++;
      }
    }
    // Conflicts are saved locally BEFORE overwriting the remote, so an
    // upload failure (or crash) can't lose the remote side of a conflict.
    await persistConflicts(total.conflicts);
    const snap = JSON.stringify(await buildSnapshot());

    if (!primary) {
      // Re-list before creating: if another device just created the file,
      // loop around and merge it instead of creating a duplicate.
      if ((await listFiles()).length) continue;
      const b = 'mihwar' + startedAt;
      const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: 'mihwar-sync.json', parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${snap}\r\n--${b}--`;
      const created = await (await ok(await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,modifiedTime,version',
        { method: 'POST', headers: { ...H, 'Content-Type': `multipart/related; boundary=${b}` }, body }))).json();
      await saveDrive({ ...cfg, lastSyncAt: startedAt, remoteVersion: created.version, remoteModifiedTime: created.modifiedTime });
      return total;
    }

    const before = await metaOf(primary.id);
    if (before.version !== primary.version || before.modifiedTime !== primary.modifiedTime) continue; // changed: re-merge
    const uploaded = await (await ok(await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${primary.id}?uploadType=media&fields=id,modifiedTime,version`,
      { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: snap }))).json();
    // Duplicates are fully merged into the primary now; remove them so the
    // folder converges to one file. Failure here is harmless (next sync retries).
    for (const dup of duplicates) {
      try { await fetch(`https://www.googleapis.com/drive/v3/files/${dup.id}`, { method: 'DELETE', headers: H }); } catch { /* ignore */ }
    }
    await saveDrive({ ...cfg, lastSyncAt: startedAt, remoteVersion: uploaded.version, remoteModifiedTime: uploaded.modifiedTime });
    return total;
  }
  throw new Error('drive changed during sync; please retry');
}
