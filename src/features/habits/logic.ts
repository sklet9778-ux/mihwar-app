import { db } from '../../db/db';
import { repos } from '../../db/repo';
import type { HabitLog } from '../../db/schema';

export async function toggleHabitDay(habitId: string, date: string) {
  const ex = await db.table<HabitLog>('habitLogs').where('[habitId+date]').equals([habitId, date]).first();
  if (!ex) await repos.habitLogs.create({ habitId, date });
  else if (ex.deletedAt) await repos.habitLogs.restore(ex.id);
  else await repos.habitLogs.remove(ex.id);
}
export async function doneDates(habitId: string): Promise<Set<string>> {
  const logs = await db.table<HabitLog>('habitLogs').where('habitId').equals(habitId).filter(l => !l.deletedAt).toArray();
  return new Set(logs.map(l => l.date));
}
