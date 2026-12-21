import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { db } from '../../db/db';
import { addLink, linkedRefs } from '../../db/links';
import { nextDue, withAnchor } from '../../domain/recurrence';
import type { Reminder, Task } from '../../db/schema';

/**
 * Toggles completion. Completing a recurring task creates the next occurrence
 * (copying links, reminder, start-date offset and parent) exactly once:
 * - a stale double-tap (record already changed since `x` was read) is a no-op;
 * - uncomplete + recomplete finds the existing successor (`recurrenceOf`) and
 *   does not create a duplicate.
 * Returns true if a new occurrence was created.
 */
export async function toggleTask(x: Task): Promise<boolean> {
  let createdId: string | null = null;
  await db.transaction('rw', [db.table('tasks'), db.table('reminders')], async () => {
    const tasks = db.table<Task>('tasks');
    const fresh = await tasks.get(x.id);
    if (!fresh || fresh.deletedAt || fresh.status !== x.status) return; // stale tap
    if (fresh.status === 'done') {
      await tasks.update(x.id, { status: 'todo', completedAt: null, updatedAt: Date.now() });
      return;
    }
    await tasks.update(x.id, { status: 'done', completedAt: Date.now(), updatedAt: Date.now() });
    if (!fresh.rrule) return;
    const successor = await tasks.filter(t => t.recurrenceOf === x.id && !t.deletedAt).first();
    if (successor) return; // already created by an earlier completion
    const rrule = withAnchor(fresh.rrule, fresh.dueDate);
    const due = nextDue(rrule, fresh.dueDate);
    const shiftDays = differenceInCalendarDays(parseISO(due), parseISO(fresh.dueDate ?? format(new Date(), 'yyyy-MM-dd')));
    const startDate = fresh.startDate && !Number.isNaN(parseISO(fresh.startDate).getTime())
      ? format(addDays(parseISO(fresh.startDate), shiftDays), 'yyyy-MM-dd') : fresh.startDate;
    const next: Task = {
      id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now(),
      title: fresh.title, description: fresh.description, startDate, dueDate: due,
      priority: fresh.priority, status: 'todo', parentTaskId: fresh.parentTaskId ?? null,
      sectionId: fresh.sectionId, tagIds: [...(fresh.tagIds ?? [])], rrule,
      completedAt: null, order: Date.now(), recurrenceOf: x.id,
    };
    await tasks.add(next);
    createdId = next.id;
    // Carry the reminder over, shifted by the same offset as the due date.
    const rem = await db.table<Reminder>('reminders')
      .filter(r => r.entityType === 'task' && r.entityId === x.id && r.enabled && !r.deletedAt).first();
    if (rem) await db.table<Reminder>('reminders').add({
      id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now(),
      entityType: 'task', entityId: next.id, title: next.title,
      fireAt: rem.fireAt + shiftDays * 86_400_000, repeat: rem.repeat,
      enabled: true, syncedToServer: false,
    });
  });
  if (!createdId) return false;
  for (const r of await linkedRefs({ type: 'task', id: x.id })) await addLink({ type: 'task', id: createdId }, r);
  return true;
}
