import { db } from '../db/db';
import { buildSnapshot, mergeRemote, type Conflict } from './merge';

declare global { interface Window { google?: any } }
export interface DriveCfg { clientId: string; lastSyncAt?: number }
export const getDrive = async (): Promise<DriveCfg | null> => (await db.table('settings').get('drive'))?.value ?? null;
export const saveDrive = (v: DriveCfg) => db.table('settings').put({ key: 'drive', value: v, updatedAt: Date.now() });
export const getConflicts = async (): Promise<Conflict[]> => (await db.table('settings').get('conflicts'))?.value ?? [];
export const setConflicts = (v: Conflict[]) => db.table('settings').put({ key: 'conflicts', value: v, updatedAt: Date.now() });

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

export async function syncNow() {
  const cfg = await getDrive(); if (!cfg?.clientId) throw new Error('clientId');
  const startedAt = Date.now(); const H = { Authorization: 'Bearer ' + (await getToken(cfg.clientId)) };
  const q = encodeURIComponent("name='mihwar-sync.json'");
  const list = await (await ok(await fetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id)`, { headers: H }))).json();
  const fileId: string | undefined = list.files?.[0]?.id; let res = { added: 0, updated: 0, deleted: 0, conflicts: [] as Conflict[] };
  if (fileId) res = await mergeRemote(await (await ok(await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, { headers: H }))).json(), cfg.lastSyncAt ?? 0);
  const snap = JSON.stringify(await buildSnapshot());
  if (fileId) await ok(await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: snap }));
  else { const b = 'mihwar' + startedAt; const body = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: 'mihwar-sync.json', parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${snap}\r\n--${b}--`;
    await ok(await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', { method: 'POST', headers: { ...H, 'Content-Type': `multipart/related; boundary=${b}` }, body })); }
  if (res.conflicts.length) await setConflicts([...(await getConflicts()), ...res.conflicts]);
  await saveDrive({ ...cfg, lastSyncAt: startedAt });
  return res;
}
