import { repos } from './repo';
import { findLinks, removeLink, type Ref } from './links';

export type RefType = 'task' | 'goal' | 'habit' | 'project' | 'skill' | 'note' | 'library' | 'path';
export interface Resolved extends Ref { title: string; path: string }

const byType = { task: repos.tasks, goal: repos.goals, habit: repos.habits, project: repos.projects, skill: repos.skills, note: repos.notes, library: repos.library, path: repos.paths } as const;
export const REF_TYPES = Object.keys(byType) as RefType[];

export function pathOf(type: string, id: string) {
  switch (type) {
    case 'goal': return `/goals/${id}`; case 'habit': return `/habits/${id}`; case 'worship': return `/worship/${id}`; case 'project': return `/projects/${id}`;
    case 'skill': return `/skills/${id}`; case 'path': return `/learning/${id}`; case 'note': return '/space';
    case 'library': return '/library'; default: return '/planning';
  }
}
export async function resolveRef(r: Ref): Promise<Resolved | null> {
  const repo = (byType as Record<string, { get(id: string): Promise<any> }>)[r.type];
  const rec = repo ? await repo.get(r.id) : null;
  if (!rec || rec.deletedAt) return null;
  return { ...r, title: rec.title, path: pathOf(r.type, r.id) };
}
export async function listOfType(type: RefType): Promise<{ id: string; title: string }[]> {
  return ((await (byType[type] as any).list()) as any[]).map(x => ({ id: x.id, title: x.title }));
}
export async function unlink(a: Ref, b: Ref) {
  for (const l of await findLinks(a)) if (l.fromId === b.id || l.toId === b.id) await removeLink(l.id);
}
