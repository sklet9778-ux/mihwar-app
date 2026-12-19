import { db } from './db';
import { repos } from './repo';
import type { Link } from './schema';
import { createRepo } from './repo';

const linkRepo = createRepo<Link>('links');
export type Ref = { type: string; id: string };

/** Links are symmetric in meaning, stored once. Duplicates are prevented. */
export async function addLink(a: Ref, b: Ref) {
  const existing = await findLinks(a);
  if (existing.some(l => (l.fromId === b.id) || (l.toId === b.id))) return;
  return linkRepo.create({ fromType: a.type, fromId: a.id, toType: b.type, toId: b.id });
}
export async function findLinks(r: Ref): Promise<Link[]> {
  const out = await db.table<Link>('links').where('[fromType+fromId]').equals([r.type, r.id]).toArray();
  const inn = await db.table<Link>('links').where('[toType+toId]').equals([r.type, r.id]).toArray();
  return [...out, ...inn].filter(l => !l.deletedAt);
}
/** Returns the *other side* of each link, for the "Linked items" UI. */
export async function linkedRefs(r: Ref): Promise<Ref[]> {
  return (await findLinks(r)).map(l => l.fromId === r.id ? { type: l.toType, id: l.toId } : { type: l.fromType, id: l.fromId });
}
export const removeLink = (id: string) => linkRepo.purge(id);
export { repos };
