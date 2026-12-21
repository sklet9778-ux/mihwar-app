import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { linkedRefs } from '../../db/links';
import { repos } from '../../db/repo';
import { goalProgress } from '../../domain/progress';
import type { Goal, Milestone } from '../../db/schema';

export const getMilestones = (ownerId: string) =>
  db.table<Milestone>('milestones').where('goalId').equals(ownerId).filter(m => !m.deletedAt).sortBy('order');

export async function computeProgress(type: 'goal' | 'project', id: string, manual?: number) {
  const milestones = await getMilestones(id);
  const refs = (await linkedRefs({ type, id })).filter(r => r.type === 'task');
  const linkedTasks = (await Promise.all(refs.map(r => repos.tasks.get(r.id)))).filter(x => x && !x.deletedAt) as { status: string }[];
  return goalProgress({ manual, milestones, linkedTasks });
}
export function useProgress(type: 'goal' | 'project', id: string, manual?: number): number {
  return useLiveQuery(() => computeProgress(type, id, manual), [type, id, manual]) ?? 0;
}
export const useGoalProgress = (g: Goal) => useProgress('goal', g.id, g.manualProgress);
/** Progress for any milestone owner (goal/project) by ref type, as used by generic detail pages. */
export function useOwnerProgress(type: string, id: string): number {
  return useProgress(type === 'goal' ? 'goal' : 'project', id);
}
