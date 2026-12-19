/** Goal progress: manual override wins; otherwise milestones, otherwise linked tasks. */
export function goalProgress(o: { manual?: number; milestones: { done: boolean }[]; linkedTasks: { status: string }[] }): number {
  if (typeof o.manual === 'number') return clamp(o.manual);
  const items = o.milestones.length ? o.milestones.map(m => m.done) : o.linkedTasks.map(t => t.status === 'done');
  return items.length ? Math.round(100 * items.filter(Boolean).length / items.length) : 0;
}
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
