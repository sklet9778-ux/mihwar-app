import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, initDb } from '../src/db/db';
import { repos } from '../src/db/repo';
import { addLink, linkedRefs } from '../src/db/links';
import { nextDue } from '../src/domain/recurrence';
import { toggleTask } from '../src/features/tasks/logic';
import { mergeRemote } from '../src/sync/merge';
import { exportAll, importMerge } from '../src/db/backup';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });

describe('recurrence', () => {
  it('computes next dates', () => {
    const today = new Date('2026-12-19T12:00:00');
    expect(nextDue('FREQ=DAILY', '2026-12-19', today)).toBe('2026-12-20');
    expect(nextDue('FREQ=WEEKLY', '2026-12-19', today)).toBe('2026-12-26');
    expect(nextDue('FREQ=MONTHLY', '2026-01-31', new Date('2026-01-31T12:00:00'))).toBe('2026-02-28');
    expect(nextDue('FREQ=YEARLY', '2026-12-19', today)).toBe('2027-12-19');
  });
  it('completing a recurring task creates the next one with links', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    const x = await repos.tasks.create({ title: 'r', priority: 'low', status: 'todo', tagIds: [], order: 0, dueDate: '2026-12-19', rrule: 'FREQ=WEEKLY' });
    await addLink({ type: 'task', id: x.id }, { type: 'goal', id: g.id });
    expect(await toggleTask(x)).toBe(true);
    const all = await repos.tasks.list();
    const next = all.find(t => t.status === 'todo')!;
    expect(all).toHaveLength(2); expect(next.dueDate).toBe('2026-12-26');
    expect(await linkedRefs({ type: 'task', id: next.id })).toEqual([{ type: 'goal', id: g.id }]);
  });
});
describe('drive merge', () => {
  it('remote tombstone deletes local record', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    // lastSync after creation: record was synced and not edited since, so the delete applies
    const r = await mergeRemote({ data: { tombstones: [{ id: g.id, table: 'goals', deletedAt: Date.now() }] } }, g.updatedAt);
    expect(r.deleted).toBe(1); expect(await repos.goals.get(g.id)).toBeUndefined();
  });
  it('adds new remote records and applies newer ones', async () => {
    const g = await repos.goals.create({ title: 'old', period: 'year', tagIds: [] });
    const r = await mergeRemote({ data: { goals: [{ ...g, title: 'new', updatedAt: g.updatedAt + 1000 }, { ...g, id: 'x1', title: 'fresh' }] } }, g.updatedAt + 500);
    expect(r.added).toBe(1); expect(r.updated).toBe(1); expect((await repos.goals.get(g.id))!.title).toBe('new');
  });
  it('reports a conflict when both sides changed since last sync', async () => {
    const g = await repos.goals.create({ title: 'a', period: 'year', tagIds: [] });
    await repos.goals.update(g.id, { title: 'local' });
    const r = await mergeRemote({ data: { goals: [{ ...g, title: 'remote', updatedAt: Date.now() + 5000 }] } }, 0);
    expect(r.conflicts).toHaveLength(1); expect((await repos.goals.get(g.id))!.title).toBe('local');
  });
});
describe('backup with files', () => {
  it('round-trips an attachment', async () => {
    await db.table('attachments').add({ id: 'a1', name: 'f.pdf', mime: 'application/pdf', size: 3, blob: new Blob(['abc'], { type: 'application/pdf' }) });
    const f = await exportAll(true); expect(f.attachments).toHaveLength(1);
    await db.table('attachments').clear(); await importMerge(f);
    expect(await db.table('attachments').get('a1')).toBeTruthy();
  });
});
