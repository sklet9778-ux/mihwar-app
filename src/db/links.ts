import { db } from './db';
import { repos } from './repo';
import type { Link } from './schema';
import { createRepo } from './repo';

const linkRepo = createRepo<Link>('links');
export type Ref = { type: string; id: string };

const sameRef = (type: string, id: string, r: Ref) => type === r.type && id === r.id;
const connects = (l: Link, a: Ref, b: Ref) =>
  (sameRef(l.fromType, l.fromId, a) && sameRef(l.toType, l.toId, b)) ||
  (sameRef(l.fromType, l.fromId, b) && sameRef(l.toType, l.toId, a));

/**
 * Links are symmetric in meaning, stored once. Idempotent: the check and the
 * write happen in one transaction, so concurrent double-taps serialize and
 * cannot create duplicates. Pre-existing duplicates are collapsed to one.
 */
export async function addLink(a: Ref, b: Ref): Promise<Link | undefined> {
  if (a.type === b.type && a.id === b.id) return undefined; // no self-links
  return db.transaction('rw', [db.table('links'), db.table('tombstones')], async () => {
    const all = await db.table<Link>('links').filter(l => !l.deletedAt && connects(l, a, b)).toArray();
    if (all.length) {
      for (const extra of all.slice(1)) {
        await db.table('links').delete(extra.id);
        await db.table('tombstones').put({ id: extra.id, table: 'links', deletedAt: Date.now() });
      }
      return all[0];
    }
    const rec: Link = { id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now(), fromType: a.type, fromId: a.id, toType: b.type, toId: b.id };
    await db.table<Link>('links').add(rec);
    return rec;
  });
}
export async function findLinks(r: Ref): Promise<Link[]> {
  const out = await db.table<Link>('links').where('[fromType+fromId]').equals([r.type, r.id]).toArray();
  const inn = await db.table<Link>('links').where('[toType+toId]').equals([r.type, r.id]).toArray();
  const seen = new Set<string>();
  return [...out, ...inn].filter(l => !l.deletedAt && !seen.has(l.id) && (seen.add(l.id), true));
}
/** Returns the *other side* of each link, for the "Linked items" UI. */
export async function linkedRefs(r: Ref): Promise<Ref[]> {
  return (await findLinks(r)).map(l => sameRef(l.fromType, l.fromId, r) ? { type: l.toType, id: l.toId } : { type: l.fromType, id: l.fromId });
}
export const removeLink = (id: string) => linkRepo.purge(id);
export { repos };
