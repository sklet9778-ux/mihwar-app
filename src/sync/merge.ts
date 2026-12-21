import { db } from '../db/db';
import { sanitizeRecord, stableStringify, isSyncableSetting, ENTITY_TABLES } from '../db/validate';
import { blobToB64, b64ToBlob, sanitizeAttachment, type AttachmentPayload } from '../db/attachmentCodec';

export interface Conflict {
  table: string; id: string;
  local: any | null; remote: any | null; // null side = deleted on that side
  kind?: 'edit' | 'delete-edit';
  tombstone?: { id: string; table: string; deletedAt: number };
  detectedAt?: number;
}
export interface MergeResult {
  added: number; updated: number; deleted: number; rejected: number;
  attachmentsAdded: number; conflicts: Conflict[];
}
export interface Snapshot {
  app: 'mihwar-sync'; format: 1; savedAt: number;
  data: Record<string, any[]>;
  attachments?: AttachmentPayload[]; attachmentsOmitted?: number;
}

/** Sync carries attachment blobs base64 only while the whole file stays modest. */
export const SYNC_ATTACHMENT_CAP = 10_000_000;

export async function buildSnapshot(): Promise<Snapshot> {
  const data: Record<string, any[]> = {};
  for (const t of db.tables) {
    if (t.name === 'attachments') continue;
    if (t.name === 'settings') {
      // Only non-secret settings sync (never drive/push/conflicts/device ids).
      data.settings = (await t.toArray()).filter((s: any) => isSyncableSetting(s.key));
      continue;
    }
    if (t.name === 'dashboard') {
      // Stamp legacy rows so dashboard order can merge by updatedAt (LWW).
      const rows = await t.toArray();
      const unstamped = rows.filter((r: any) => typeof r.updatedAt !== 'number');
      if (unstamped.length) {
        const at = Date.now();
        for (const r of unstamped) r.updatedAt = at;
        await t.bulkPut(rows);
      }
      data.dashboard = rows;
      continue;
    }
    data[t.name] = await t.toArray();
  }
  const snap: Snapshot = { app: 'mihwar-sync', format: 1, savedAt: Date.now(), data };
  const atts = (await db.table('attachments').toArray()).sort((a: any, b: any) => String(a.id).localeCompare(String(b.id)));
  const total = atts.reduce((n: number, a: any) => n + (a.size ?? a.blob?.size ?? 0), 0);
  if (total <= SYNC_ATTACHMENT_CAP) {
    snap.attachments = await Promise.all(atts.map(async (a: any) =>
      ({ id: a.id, name: a.name, mime: a.mime, size: a.size ?? a.blob.size, data: await blobToB64(a.blob) })));
  } else {
    snap.attachmentsOmitted = atts.length; // too big for the sync file; backup export still includes them
  }
  return snap;
}

const effTs = (r: any): number => (typeof r?.updatedAt === 'number' ? r.updatedAt : 0);

/**
 * Record-level merge. Newer wins, but:
 * - both sides changed since lastSync -> conflict, local kept;
 * - delete-vs-edit (either direction) -> conflict, never a silent delete;
 * - far-future timestamps are clamped to now (clock-skew mitigation);
 * - equal timestamps with different content tie-break deterministically
 *   (larger stable JSON wins) so devices converge instead of flip-flopping;
 * - invalid records are rejected, secret settings never imported.
 */
export async function mergeRemote(remote: { data: Record<string, any[]>; attachments?: unknown[] }, lastSync: number): Promise<MergeResult> {
  if (!remote || typeof remote !== 'object' || !remote.data || typeof remote.data !== 'object' || Array.isArray(remote.data))
    throw new Error('invalid remote snapshot');
  const now = Date.now();
  const out: MergeResult = { added: 0, updated: 0, deleted: 0, rejected: 0, attachmentsAdded: 0, conflicts: [] };
  const conflict = (c: Conflict) => out.conflicts.push({ kind: 'edit', detectedAt: now, ...c });

  // Sanitize everything up front; index remote records for tombstone checks.
  const clean: Record<string, any[]> = {};
  const remoteById = new Map<string, any>();
  for (const table of [...ENTITY_TABLES, 'dashboard', 'settings', 'tombstones']) {
    const rows = remote.data[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) { out.rejected++; continue; }
    clean[table] = [];
    for (const raw of rows) {
      const rec = sanitizeRecord(table, raw, { now }); // lenient, clamps future ts
      if (!rec) { out.rejected++; continue; }
      clean[table].push(rec);
      remoteById.set(table + ':' + (table === 'settings' ? rec.key : rec.id), rec);
    }
  }

  await db.transaction('rw', db.tables, async () => {
    const tombs = db.table('tombstones');
    const localTombs = new Map<string, any>((await tombs.toArray()).map((x: any) => [x.table + ':' + x.id, x]));

    // --- remote tombstones vs local records (delete-vs-edit) ---
    for (const tb of clean.tombstones ?? []) {
      const key = tb.table + ':' + tb.id;
      const loc = db.tables.some(t => t.name === tb.table) ? await db.table(tb.table).get(tb.id) : undefined;
      const remoteRec = remoteById.get(key);
      if (remoteRec && effTs(remoteRec) > tb.deletedAt) continue; // resurrected in same snapshot
      if (loc) {
        if (effTs(loc) > lastSync && tb.deletedAt > lastSync) {
          conflict({ table: tb.table, id: tb.id, local: loc, remote: null, kind: 'delete-edit', tombstone: tb });
          continue; // keep local, don't store tombstone until resolved
        }
        if (effTs(loc) > tb.deletedAt && tb.deletedAt <= lastSync) continue; // stale tombstone, local edit is newer
        await db.table(tb.table).delete(tb.id);
        out.deleted++;
      }
      if (!localTombs.has(key)) { await tombs.put(tb); localTombs.set(key, tb); }
    }

    // --- records ---
    for (const table of [...ENTITY_TABLES, 'dashboard', 'settings']) {
      const t = db.table(table);
      const pk = table === 'settings' ? 'key' : 'id';
      for (const rec of clean[table] ?? []) {
        const id = rec[pk];
        const tb = localTombs.get(table + ':' + id);
        if (tb) {
          if (effTs(rec) > tb.deletedAt && tb.deletedAt <= lastSync) {
            await tombs.delete(tb.id); localTombs.delete(table + ':' + id); // resurrection after resolved conflict
          } else if (effTs(rec) > lastSync && tb.deletedAt > lastSync) {
            conflict({ table, id, local: null, remote: rec, kind: 'delete-edit', tombstone: tb });
            continue;
          } else continue; // deleted locally, remote copy is older/already known
        }
        const loc = await t.get(id);
        if (!loc) { await t.put(rec); out.added++; continue; }
        if (stableStringify(rec) === stableStringify(loc)) continue;
        const rTs = effTs(rec), lTs = effTs(loc);
        if (rTs > lastSync && lTs > lastSync) { conflict({ table, id, local: loc, remote: rec }); continue; }
        if (rTs > lTs) { await t.put(rec); out.updated++; }
        else if (rTs === lTs && stableStringify(rec) > stableStringify(loc)) { await t.put(rec); out.updated++; }
      }
    }

    // --- attachments: add missing only, never overwrite a local blob ---
    for (const raw of remote.attachments ?? []) {
      const a = sanitizeAttachment(raw);
      if (!a) { out.rejected++; continue; }
      if (!(await db.table('attachments').get(a.id))) {
        await db.table('attachments').add({ id: a.id, name: a.name, mime: a.mime, size: a.size, blob: b64ToBlob(a.data, a.mime) });
        out.attachmentsAdded++;
      }
    }
  });
  return out;
}

export interface ResolveResult { applied: boolean; stale?: boolean; conflict?: Conflict }

/**
 * Apply a conflict resolution WITHOUT overwriting edits made after the
 * conflict was detected: keep-local bumps the *current* record, and
 * keep-remote refuses (stale:true, refreshed conflict returned for the UI to
 * re-present) when the local record changed in the meantime.
 */
export async function resolveConflict(c: Conflict, keep: 'local' | 'remote'): Promise<ResolveResult> {
  const now = Date.now();
  const t = db.table(c.table);
  const current = await t.get(c.id);
  const bump = (rec: any) => c.table === 'settings'
    ? { key: c.id, value: rec.value, updatedAt: now }
    : { ...rec, updatedAt: now };

  if (c.kind === 'delete-edit' && c.remote === null) { // remote deleted, local edited
    if (keep === 'local') {
      if (current) await t.put(bump(current)); // newer updatedAt wins over the tombstone elsewhere
      return { applied: true };
    }
    if (current && effTs(current) > effTs(c.local))
      return { applied: false, stale: true, conflict: { ...c, local: current, detectedAt: now } };
    await db.transaction('rw', [t, db.table('tombstones')], async () => {
      await t.delete(c.id);
      await db.table('tombstones').put(c.tombstone ?? { id: c.id, table: c.table, deletedAt: now });
    });
    return { applied: true };
  }
  if (c.kind === 'delete-edit' && c.local === null) { // local deleted, remote edited
    if (keep === 'local') {
      await db.table('tombstones').put({ id: c.id, table: c.table, deletedAt: now }); // re-assert delete
      return { applied: true };
    }
    if (current && stableStringify(current) !== stableStringify(c.remote))
      return { applied: false, stale: true, conflict: { ...c, local: current, kind: 'edit', detectedAt: now } };
    await db.transaction('rw', [t, db.table('tombstones')], async () => {
      await t.put(bump(c.remote));
      await db.table('tombstones').delete(c.id);
    });
    return { applied: true };
  }
  // plain edit conflict
  if (keep === 'local') {
    if (current) await t.put(bump(current));
    return { applied: true };
  }
  if (!current || effTs(current) > effTs(c.local))
    return { applied: false, stale: true, conflict: { ...c, local: current ?? null, kind: current ? 'edit' : 'delete-edit', detectedAt: now } };
  await t.put(bump(c.remote));
  return { applied: true };
}
