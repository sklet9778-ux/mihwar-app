import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, initDb } from '../src/db/db';
import { repos } from '../src/db/repo';
import { addLink } from '../src/db/links';
import { computeProgress } from '../src/features/goals/progress';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });
describe('computeProgress', () => {
  it('uses milestones, else linked tasks, for projects', async () => {
    const p = await repos.projects.create({ title: 'p', status: 'active' });
    const task = await repos.tasks.create({ title: 't', priority: 'low', status: 'done', tagIds: [], order: 0 });
    await addLink({ type: 'project', id: p.id }, { type: 'task', id: task.id });
    expect(await computeProgress('project', p.id)).toBe(100);
    await repos.milestones.create({ goalId: p.id, title: 'a', done: true, order: 1 });
    await repos.milestones.create({ goalId: p.id, title: 'b', done: false, order: 2 });
    expect(await computeProgress('project', p.id)).toBe(50);
  });
});
