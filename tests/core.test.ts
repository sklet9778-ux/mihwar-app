import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, initDb } from '../src/db/db';
import { repos } from '../src/db/repo';
import { addLink, linkedRefs } from '../src/db/links';
import { exportAll, importMerge } from '../src/db/backup';
import { streaks } from '../src/domain/streak';
import { goalProgress } from '../src/domain/progress';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });

describe('repo', () => {
  it('create/update/soft-delete/restore/purge', async () => {
    const t = await repos.tasks.create({ title: 'a', priority: 'low', status: 'todo', tagIds: [], order: 0 });
    await repos.tasks.update(t.id, { title: 'b' });
    expect((await repos.tasks.get(t.id))!.title).toBe('b');
    await repos.tasks.remove(t.id);
    expect(await repos.tasks.list()).toHaveLength(0);
    await repos.tasks.restore(t.id);
    expect(await repos.tasks.list()).toHaveLength(1);
    await repos.tasks.purge(t.id);
    expect(await repos.tasks.get(t.id)).toBeUndefined();
    expect(await db.table('tombstones').count()).toBe(1);
  });
  it('search works', async () => {
    await repos.notes.create({ kind: 'note', title: 'Hello مرحبا', body: '', tagIds: [] });
    expect(await repos.notes.search('مرحبا', ['title'])).toHaveLength(1);
  });
});

describe('links', () => {
  it('links both directions without duplicates', async () => {
    const task = await repos.tasks.create({ title: 't', priority: 'low', status: 'todo', tagIds: [], order: 0 });
    const goal = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    await addLink({ type: 'task', id: task.id }, { type: 'goal', id: goal.id });
    await addLink({ type: 'goal', id: goal.id }, { type: 'task', id: task.id });
    expect(await linkedRefs({ type: 'task', id: task.id })).toEqual([{ type: 'goal', id: goal.id }]);
    expect(await linkedRefs({ type: 'goal', id: goal.id })).toEqual([{ type: 'task', id: task.id }]);
  });
});

describe('backup', () => {
  it('export then merge-import is idempotent and keeps newer local data', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    const file = await exportAll();
    await repos.goals.update(g.id, { title: 'newer' });
    const r = await importMerge(file);
    expect(r.added).toBe(0);
    expect((await repos.goals.get(g.id))!.title).toBe('newer');
  });
  it('rejects invalid files', async () => { await expect(importMerge({})).rejects.toThrow(); });
});

describe('domain', () => {
  const d = (s: string) => new Date(s + 'T12:00:00');
  it('streak counts, skips unscheduled days, unfinished today does not break', () => {
    const done = new Set(['2026-12-16', '2026-12-17', '2026-12-18']);
    expect(streaks([0,1,2,3,4,5,6], done, d('2026-12-19')).current).toBe(3);
    expect(streaks([1,2,3], new Set(['2026-12-14','2026-12-15','2026-12-16']), d('2026-12-19')).current).toBe(3);
  });
  it('goal progress', () => {
    expect(goalProgress({ milestones: [{done:true},{done:false}], linkedTasks: [] })).toBe(50);
    expect(goalProgress({ manual: 130, milestones: [], linkedTasks: [] })).toBe(100);
  });
});
