import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, initDb } from '../src/db/db';
import { repos } from '../src/db/repo';
import { doneDates, toggleHabitDay } from '../src/features/habits/logic';
import { addLink, linkedRefs } from '../src/db/links';
import { resolveRef, unlink } from '../src/db/entities';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });

describe('habit logs', () => {
  it('toggle on, off, on without duplicates', async () => {
    const h = await repos.habits.create({ title: 'h', days: [0,1,2,3,4,5,6], tagIds: [] });
    await toggleHabitDay(h.id, '2026-12-19');
    expect((await doneDates(h.id)).has('2026-12-19')).toBe(true);
    await toggleHabitDay(h.id, '2026-12-19');
    expect((await doneDates(h.id)).size).toBe(0);
    await toggleHabitDay(h.id, '2026-12-19');
    expect((await doneDates(h.id)).size).toBe(1);
    expect(await db.table('habitLogs').count()).toBe(1);
  });
});
describe('links with entities', () => {
  it('resolve titles, hide deleted, unlink', async () => {
    const g = await repos.goals.create({ title: 'G', period: 'year', tagIds: [] });
    const h = await repos.habits.create({ title: 'H', days: [1], tagIds: [] });
    await addLink({ type: 'habit', id: h.id }, { type: 'goal', id: g.id });
    expect((await resolveRef({ type: 'goal', id: g.id }))!.title).toBe('G');
    await repos.goals.remove(g.id);
    expect(await resolveRef({ type: 'goal', id: g.id })).toBeNull();
    await unlink({ type: 'habit', id: h.id }, { type: 'goal', id: g.id });
    expect(await linkedRefs({ type: 'habit', id: h.id })).toHaveLength(0);
  });
});
