import { db } from './db';

export const BACKUP_FORMAT = 1;
export interface BackupFile { app: 'mihwar'; format: number; schemaVersion: number; exportedAt: number; data: Record<string, any[]> }

export async function exportAll(): Promise<BackupFile> {
  const data: Record<string, any[]> = {};
  for (const t of db.tables) if (t.name !== 'attachments') data[t.name] = await t.toArray();
  return { app: 'mihwar', format: BACKUP_FORMAT, schemaVersion: db.verno, exportedAt: Date.now(), data };
}

export function validate(f: any): f is BackupFile {
  return f?.app === 'mihwar' && typeof f.format === 'number' && f.format <= BACKUP_FORMAT && f.data && typeof f.data === 'object';
}

/** Merge import: never wipes existing data. Newer updatedAt wins; tombstoned ids are skipped. */
export async function importMerge(f: unknown): Promise<{ added: number; updated: number; skipped: number }> {
  if (!validate(f)) throw new Error('Invalid backup file');
  const stats = { added: 0, updated: 0, skipped: 0 };
  const tables = db.tables.filter(t => f.data[t.name] && t.name !== 'attachments');
  await db.transaction('rw', db.tables, async () => {
    const tombs = new Set((await db.table('tombstones').toArray()).map(x => x.id));
    for (const t of tables) {
      const key = t.schema.primKey.name;
      for (const rec of f.data[t.name]) {
        if (tombs.has(rec[key])) { stats.skipped++; continue; }
        const cur = await t.get(rec[key]);
        if (!cur) { await t.put(rec); stats.added++; }
        else if ((rec.updatedAt ?? 0) > (cur.updatedAt ?? 0)) { await t.put(rec); stats.updated++; }
        else stats.skipped++;
      }
    }
  });
  return stats;
}
