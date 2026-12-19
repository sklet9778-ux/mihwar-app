import Dexie from 'dexie';
import { DB_NAME, DB_VERSION, STORES } from './schema';

export const db = new Dexie(DB_NAME);
// Each future schema change = a NEW db.version(n) block + upgrade(); never edit old ones.
db.version(DB_VERSION).stores(STORES);

const BACKUP_DB = 'mihwar-backups';

/** Call BEFORE db.open(): if an older schema exists, snapshot it into a separate database. */
export async function backupBeforeUpgrade(): Promise<boolean> {
  if (!(await Dexie.exists(DB_NAME))) return false;
  const old = new Dexie(DB_NAME);
  await old.open();
  try {
    if (old.verno >= DB_VERSION) return false;
    const dump: Record<string, unknown[]> = {};
    for (const t of old.tables) if (t.name !== 'attachments') dump[t.name] = await t.toArray();
    const b = new Dexie(BACKUP_DB);
    b.version(1).stores({ snapshots: '++id, at' });
    await b.table('snapshots').add({ at: Date.now(), fromVersion: old.verno, dump });
    const all = await b.table('snapshots').orderBy('at').primaryKeys();
    if (all.length > 3) await b.table('snapshots').bulkDelete(all.slice(0, all.length - 3));
    b.close();
    return true;
  } finally { old.close(); }
}

export async function initDb() {
  await backupBeforeUpgrade();
  await db.open();
  try { await navigator.storage?.persist?.(); } catch { /* not critical */ }
}
