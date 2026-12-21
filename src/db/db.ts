import Dexie from 'dexie';
import { DB_NAME, DB_VERSION, STORES } from './schema';

export const db = new Dexie(DB_NAME);
// Each future schema change = a NEW db.version(n) block + upgrade(); never edit old ones.
db.version(DB_VERSION).stores(STORES);

const BACKUP_DB = 'mihwar-backups';
const backupDb = () => { const b = new Dexie(BACKUP_DB); b.version(1).stores({ snapshots: '++id, at' }); return b; };

export class QuotaError extends Error {
  code = 'storage-full';
  constructor() { super('Storage is full on this device / مساحة التخزين ممتلئة على هذا الجهاز'); this.name = 'QuotaError'; }
}
export const isQuotaError = (e: unknown): boolean =>
  e instanceof QuotaError || (e as { name?: string })?.name === 'QuotaExceededError' ||
  /quota/i.test(String((e as { message?: string })?.message ?? ''));
/** Wrap a write so quota failures surface as one recognizable error for the UI. */
export async function guardQuota<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) { throw isQuotaError(e) ? new QuotaError() : e; }
}
export async function storageEstimate(): Promise<{ usage?: number; quota?: number }> {
  try { return (await navigator.storage?.estimate?.()) ?? {}; } catch { return {}; }
}

/** Call BEFORE db.open(): if an older schema exists, snapshot it into a separate database. */
export async function backupBeforeUpgrade(): Promise<boolean> {
  if (!(await Dexie.exists(DB_NAME))) return false;
  const old = new Dexie(DB_NAME);
  await old.open();
  try {
    if (old.verno >= DB_VERSION) return false;
    const dump: Record<string, unknown[]> = {};
    // Attachments included: blobs survive structured clone, and a restore
    // without the PDFs would silently lose library files.
    for (const t of old.tables) dump[t.name] = await t.toArray();
    const b = backupDb();
    try {
      await b.table('snapshots').add({ at: Date.now(), fromVersion: old.verno, dump });
      const all = await b.table('snapshots').orderBy('at').primaryKeys();
      if (all.length > 3) await b.table('snapshots').bulkDelete(all.slice(0, all.length - 3));
    } finally { b.close(); }
    return true;
  } finally { old.close(); }
}

export interface SnapshotMeta { id: number; at: number; fromVersion: number }
export async function listSnapshots(): Promise<SnapshotMeta[]> {
  if (!(await Dexie.exists(BACKUP_DB))) return [];
  const b = backupDb();
  try { return (await b.table('snapshots').orderBy('at').toArray()).map(s => ({ id: s.id, at: s.at, fromVersion: s.fromVersion })); }
  finally { b.close(); }
}

/**
 * Restore path after a failed upgrade: wipe the (possibly half-upgraded) main
 * database, recreate it at the current schema, and load the newest pre-upgrade
 * snapshot into it. Returns false when no snapshot exists. Also usable from a
 * "restore snapshot" button in settings.
 */
export async function restoreLatestSnapshot(): Promise<boolean> {
  if (!(await Dexie.exists(BACKUP_DB))) return false;
  const b = backupDb();
  let snap: { dump: Record<string, unknown[]> } | undefined;
  try { snap = await b.table('snapshots').orderBy('at').last(); } finally { b.close(); }
  if (!snap?.dump) return false;
  db.close();
  await Dexie.delete(DB_NAME);
  await db.open();
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) {
      const rows = snap!.dump[t.name];
      if (Array.isArray(rows) && rows.length) await t.bulkPut(rows as never[]);
    }
  });
  return true;
}

export interface InitResult { restored: boolean; warning?: string }

/**
 * Open the database without bricking the app: a failed pre-upgrade snapshot
 * (e.g. quota) only warns, and a failed open/upgrade falls back to restoring
 * the newest snapshot. Throws only when there is nothing to restore from.
 */
export async function initDb(): Promise<InitResult> {
  let warning: string | undefined;
  try { await backupBeforeUpgrade(); }
  catch (e) { warning = isQuotaError(e) ? 'snapshot-skipped-quota' : 'snapshot-skipped'; }
  try {
    await db.open();
  } catch (openErr) {
    let restored = false;
    try { restored = await restoreLatestSnapshot(); } catch { /* fall through */ }
    if (!restored) throw openErr;
    return { restored: true, warning: 'restored-from-snapshot' };
  }
  try { await navigator.storage?.persist?.(); } catch { /* not critical */ }
  return { restored: false, warning };
}
