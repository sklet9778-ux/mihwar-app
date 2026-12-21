import { db, guardQuota } from './db';
import type { Base, DashboardWidget, ID } from './schema';

const uid = () => crypto.randomUUID();
const now = () => Date.now();
const tbl = (name: string) => db.table<any, ID>(name);

/**
 * Permanent-delete orphan cleanup, run inside one transaction over all tables.
 * Children that only exist for their parent are purged with it (each gets its
 * own tombstone so sync can't resurrect them); references from records that
 * have independent value (time history, section membership, tags) are detached
 * instead of deleting those records.
 */
async function purgeInTx(rootTable: string, rootId: ID): Promise<void> {
  // Iterative (explicit stack) rather than recursive: deeply nested async
  // calls inside a Dexie transaction can lose the transaction zone.
  const queue: [string, ID][] = [[rootTable, rootId]];
  const seen = new Set<string>();
  while (queue.length) {
    const [table, id] = queue.pop()!;
    const key = table + ':' + id;
    if (seen.has(key)) continue;
    seen.add(key);
    const rec = await tbl(table).get(id);
    const children = async (child: string, field: string) => {
      for (const c of await tbl(child).filter((x: any) => x[field] === id).toArray()) queue.push([child, c.id]);
    };
    const detach = async (child: string, field: string) => {
      for (const c of await tbl(child).filter((x: any) => x[field] === id).toArray())
        await tbl(child).update(c.id, { [field]: null, updatedAt: now() });
    };
    switch (table) {
      case 'tasks':
        await children('tasks', 'parentTaskId');              // subtasks
        await children('reminders', 'entityId');              // its reminders
        await detach('timeSessions', 'taskId');                // keep time history
        break;
      case 'goals': case 'projects':
        await children('milestones', 'goalId');
        await children('achievements', 'goalId');
        break;
      case 'paths': await children('courses', 'pathId'); break;   // -> lessons via courses
      case 'courses': await children('lessons', 'courseId'); break;
      case 'habits': await children('habitLogs', 'habitId'); break;
      case 'library':
        if (rec?.attachmentId) {
          const others = await tbl('library').filter((x: any) => x.attachmentId === rec.attachmentId && x.id !== id).count();
          if (!others) await tbl('attachments').delete(rec.attachmentId);
        }
        break;
      case 'sections':
        await detach('sections', 'parentId');
        for (const child of ['tasks', 'goals', 'habits', 'paths', 'projects', 'notes']) await detach(child, 'sectionId');
        break;
      case 'tags':
        for (const child of ['tasks', 'goals', 'habits', 'notes', 'library'])
          for (const c of await tbl(child).filter((x: any) => Array.isArray(x.tagIds) && x.tagIds.includes(id)).toArray())
            await tbl(child).update(c.id, { tagIds: c.tagIds.filter((t: ID) => t !== id), updatedAt: now() });
        break;
    }
    // Links touching this record, either side (tombstoned so they stay gone).
    for (const l of await tbl('links').filter((x: any) => x.fromId === id || x.toId === id).toArray()) {
      await tbl('links').delete(l.id);
      await tbl('tombstones').put({ id: l.id, table: 'links', deletedAt: now() });
    }
    await tbl(table).delete(id);
    await tbl('tombstones').put({ id, table, deletedAt: now() });
  }
}

export function createRepo<T extends Base>(name: string) {
  const t = () => db.table<T, ID>(name);
  return {
    async create(data: Omit<T, keyof Base>): Promise<T> {
      const rec = { ...data, id: uid(), createdAt: now(), updatedAt: now() } as T;
      await guardQuota(t().add(rec));
      return rec;
    },
    get: (id: ID) => t().get(id),
    async update(id: ID, patch: Partial<Omit<T, 'id' | 'createdAt'>>) {
      const n = await guardQuota(t().update(id, { ...patch, updatedAt: now() } as never));
      if (!n) throw new Error(`${name}:${id} not found`);
    },
    /** Active = not deleted, not archived. */
    async list(opts: { archived?: boolean; deleted?: boolean } = {}): Promise<T[]> {
      return t().filter(r =>
        (opts.deleted ? !!r.deletedAt : !r.deletedAt) &&
        (opts.deleted ? true : opts.archived ? !!r.archivedAt : !r.archivedAt)).toArray();
    },
    /** Soft delete -> trash. Nothing is ever removed automatically. */
    remove: (id: ID) => guardQuota(t().update(id, { deletedAt: now(), updatedAt: now() } as never)),
    /** Restore from trash/archive back to ACTIVE (clears both flags). */
    restore: (id: ID) => guardQuota(t().update(id, { deletedAt: null, archivedAt: null, updatedAt: now() } as never)),
    archive: (id: ID) => guardQuota(t().update(id, { archivedAt: now(), updatedAt: now() } as never)),
    unarchive: (id: ID) => guardQuota(t().update(id, { archivedAt: null, updatedAt: now() } as never)),
    /** Permanent delete (user-confirmed in UI): tombstone + orphan cleanup (children, attachments, links, reminders). */
    purge: (id: ID) => guardQuota(db.transaction('rw', db.tables, () => purgeInTx(name, id))),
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

/**
 * Every entity type that can appear in trash/archive, including the ones the
 * current UI omits (milestones, achievements, lessons, courses, habit logs,
 * time sessions, tags, reminders). Trash/archive pages should iterate this
 * instead of a hand-picked subset so nothing soft-deleted is unrestorable.
 */
export const TRASH_SETS = (Object.entries(repos) as [string, (typeof repos)[keyof typeof repos]][])
  .map(([key, repo]) => ({
    key, repo,
    title: (r: any): string => r?.title ?? r?.name ?? r?.text ?? r?.activity ?? r?.date ?? r?.id ?? '',
  }));

/** Save dashboard layout/order with a fresh updatedAt so it can sync/backup by LWW. */
export async function saveDashboard(rows: DashboardWidget[]): Promise<void> {
  const at = now();
  await guardQuota(db.table('dashboard').bulkPut(rows.map((r, i) => ({ ...r, order: i, updatedAt: at }))));
}
export const getDashboard = (): Promise<DashboardWidget[]> =>
  db.table<DashboardWidget>('dashboard').orderBy('order').toArray();
