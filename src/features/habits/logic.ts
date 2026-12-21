import { db } from '../../db/db';
import type { HabitLog } from '../../db/schema';

/**
 * Toggle one habit day. Check-and-write run in a single transaction so
 * concurrent double-taps serialize instead of both creating a log row;
 * pre-existing duplicate rows for the day are collapsed to one.
 */
export async function toggleHabitDay(habitId: string, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('invalid date: ' + date);
  await db.transaction('rw', [db.table('habitLogs'), db.table('tombstones')], async () => {
    const t = db.table<HabitLog>('habitLogs');
    const all = await t.where('[habitId+date]').equals([habitId, date]).toArray();
    const [ex, ...extras] = all;
    for (const extra of extras) {
      await t.delete(extra.id);
      await db.table('tombstones').put({ id: extra.id, table: 'habitLogs', deletedAt: Date.now() });
    }
    if (!ex) await t.add({ id: crypto.randomUUID(), createdAt: Date.now(), updatedAt: Date.now(), habitId, date });
    else if (ex.deletedAt) await t.update(ex.id, { deletedAt: null, archivedAt: null, updatedAt: Date.now() });
    else await t.update(ex.id, { deletedAt: Date.now(), updatedAt: Date.now() });
  });
}
export async function doneDates(habitId: string): Promise<Set<string>> {
  const logs = await db.table<HabitLog>('habitLogs').where('habitId').equals(habitId).filter(l => !l.deletedAt).toArray();
  return new Set(logs.map(l => l.date));
}
