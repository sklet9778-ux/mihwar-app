import { db } from './db';
import type { Base, ID } from './schema';

const uid = () => crypto.randomUUID();
const now = () => Date.now();

export function createRepo<T extends Base>(name: string) {
  const t = () => db.table<T, ID>(name);
  return {
    async create(data: Omit<T, keyof Base>): Promise<T> {
      const rec = { ...data, id: uid(), createdAt: now(), updatedAt: now() } as T;
      await t().add(rec);
      return rec;
    },
    get: (id: ID) => t().get(id),
    async update(id: ID, patch: Partial<Omit<T, 'id' | 'createdAt'>>) {
      const n = await t().update(id, { ...patch, updatedAt: now() } as never);
      if (!n) throw new Error(`${name}:${id} not found`);
    },
    /** Active = not deleted, not archived. */
    async list(opts: { archived?: boolean; deleted?: boolean } = {}): Promise<T[]> {
      return t().filter(r =>
        (opts.deleted ? !!r.deletedAt : !r.deletedAt) &&
        (opts.deleted ? true : opts.archived ? !!r.archivedAt : !r.archivedAt)).toArray();
    },
    /** Soft delete -> trash. Nothing is ever removed automatically. */
    remove: (id: ID) => t().update(id, { deletedAt: now(), updatedAt: now() } as never),
    restore: (id: ID) => t().update(id, { deletedAt: null, updatedAt: now() } as never),
    archive: (id: ID) => t().update(id, { archivedAt: now(), updatedAt: now() } as never),
    unarchive: (id: ID) => t().update(id, { archivedAt: null, updatedAt: now() } as never),
    /** Permanent delete (user-confirmed in UI): writes a tombstone so sync won't resurrect it, and drops its links. */
    async purge(id: ID) {
      await db.transaction('rw', [t(), db.table('links'), db.table('tombstones')], async () => {
        await t().delete(id);
        await db.table('links').where('fromId').equals(id).or('toId').equals(id).delete().catch(async () => {
          const all = await db.table('links').filter(l => l.fromId === id || l.toId === id).primaryKeys();
          await db.table('links').bulkDelete(all);
        });
        await db.table('tombstones').put({ id, table: name, deletedAt: now() });
      });
    },
    /** Real search over text fields. */
    async search(q: string, fields: (keyof T)[]): Promise<T[]> {
      const s = q.trim().toLowerCase();
      if (!s) return [];
      return t().filter(r => !r.deletedAt && fields.some(f => String(r[f] ?? '').toLowerCase().includes(s))).toArray();
    },
  };
}

export const repos = {
  sections: createRepo<import('./schema').Section>('sections'),
  tags: createRepo<import('./schema').Tag>('tags'),
  tasks: createRepo<import('./schema').Task>('tasks'),
  goals: createRepo<import('./schema').Goal>('goals'),
  milestones: createRepo<import('./schema').Milestone>('milestones'),
  achievements: createRepo<import('./schema').Achievement>('achievements'),
  habits: createRepo<import('./schema').Habit>('habits'),
  habitLogs: createRepo<import('./schema').HabitLog>('habitLogs'),
  timeSessions: createRepo<import('./schema').TimeSession>('timeSessions'),
  paths: createRepo<import('./schema').LearningPath>('paths'),
  courses: createRepo<import('./schema').Course>('courses'),
  lessons: createRepo<import('./schema').Lesson>('lessons'),
  skills: createRepo<import('./schema').Skill>('skills'),
  projects: createRepo<import('./schema').Project>('projects'),
  notes: createRepo<import('./schema').Note>('notes'),
  library: createRepo<import('./schema').LibraryItem>('library'),
  reminders: createRepo<import('./schema').Reminder>('reminders'),
};
