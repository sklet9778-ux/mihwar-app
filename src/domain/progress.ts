/** Goal progress: manual override wins; otherwise milestones, otherwise linked tasks. */
export function goalProgress(o: { manual?: number; milestones: { done: boolean }[]; linkedTasks: { status: string }[] }): number {
  // NaN/Infinity manual values (bad import, 0/0 in UI) must not poison the result:
  // ignore them and fall through to the computed progress.
  if (typeof o.manual === 'number' && Number.isFinite(o.manual)) return clamp(o.manual);
  const milestones = Array.isArray(o.milestones) ? o.milestones : [];
  const linkedTasks = Array.isArray(o.linkedTasks) ? o.linkedTasks : [];
  const items = milestones.length ? milestones.map(m => !!m?.done) : linkedTasks.map(t => t?.status === 'done');
  if (!items.length) return 0;
  const pct = Math.round(100 * items.filter(Boolean).length / items.length);
  return Number.isFinite(pct) ? clamp(pct) : 0;
}
const clamp = (n: number) => Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
