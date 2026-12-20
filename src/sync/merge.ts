import { db } from '../db/db';

export interface Conflict { table: string; id: string; local: any; remote: any }
const SKIP = new Set(['attachments', 'settings']);

export async function buildSnapshot() {
  const data: Record<string, any[]> = {};
  for (const t of db.tables) if (!SKIP.has(t.name)) data[t.name] = await t.toArray();
  return { app: 'mihwar-sync', format: 1, savedAt: Date.now(), data };
}
/** Record-level merge. Newer wins, but if both sides changed since lastSync the local copy is kept and a conflict is reported. */
export async function mergeRemote(remote: { data: Record<string, any[]> }, lastSync: number) {
  const out = { added: 0, updated: 0, deleted: 0, conflicts: [] as Conflict[] };
  await db.transaction('rw', db.tables, async () => {
    const tombs = db.table('tombstones');
    for (const tb of remote.data.tombstones ?? []) {
      if (!(await tombs.get(tb.id))) await tombs.put(tb);
      if (db.tables.some(t => t.name === tb.table) && (await db.table(tb.table).get(tb.id))) { await db.table(tb.table).delete(tb.id); out.deleted++; }
    }
    const dead = new Set((await tombs.toArray()).map((x: any) => x.id));
    for (const t of db.tables) {
      if (SKIP.has(t.name) || t.name === 'tombstones') continue;
      for (const rec of remote.data[t.name] ?? []) {
        if (dead.has(rec.id)) continue;
        const loc = await t.get(rec.id);
        if (!loc) { await t.put(rec); out.added++; continue; }
        if (rec.updatedAt === undefined || rec.updatedAt === loc.updatedAt) continue;
        if (rec.updatedAt > lastSync && loc.updatedAt > lastSync && JSON.stringify(rec) !== JSON.stringify(loc)) { out.conflicts.push({ table: t.name, id: rec.id, local: loc, remote: rec }); continue; }
        if (rec.updatedAt > loc.updatedAt) { await t.put(rec); out.updated++; }
      }
    }
  });
  return out;
}
export async function resolveConflict(c: Conflict, keep: 'local' | 'remote') {
  const rec = { ...(keep === 'local' ? c.local : c.remote), updatedAt: Date.now() };
  await db.table(c.table).put(rec);
}
