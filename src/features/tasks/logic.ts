import { repos } from '../../db/repo';
import { addLink, linkedRefs } from '../../db/links';
import { nextDue } from '../../domain/recurrence';
import type { Task } from '../../db/schema';

/** Toggles completion. Completing a recurring task creates the next occurrence and copies its links. Returns true if a new one was created. */
export async function toggleTask(x: Task): Promise<boolean> {
  if (x.status === 'done') { await repos.tasks.update(x.id, { status: 'todo', completedAt: null }); return false; }
  await repos.tasks.update(x.id, { status: 'done', completedAt: Date.now() });
  if (!x.rrule) return false;
  const n = await repos.tasks.create({ title: x.title, description: x.description, dueDate: nextDue(x.rrule, x.dueDate), priority: x.priority, status: 'todo', tagIds: x.tagIds, rrule: x.rrule, sectionId: x.sectionId, order: Date.now() });
  for (const r of await linkedRefs({ type: 'task', id: x.id })) await addLink({ type: 'task', id: n.id }, r);
  return true;
}
