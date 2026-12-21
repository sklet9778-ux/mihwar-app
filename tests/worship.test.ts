import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, initDb } from '../src/db/db';
import { repos } from '../src/db/repo';
import { sanitizeRecord } from '../src/db/validate';
import { WORSHIP_DEFAULTS, ensureWorshipDefaults, groupWorship, habitTitle, isWorship } from '../src/features/worship/logic';
import type { Habit } from '../src/db/schema';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });

describe('worship defaults', () => {
  it('covers prayers, adhkar, quran, nawafil and Mon/Thu fasting with unique seed keys', () => {
    const keys = WORSHIP_DEFAULTS.map(d => d.seedKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(WORSHIP_DEFAULTS.filter(d => d.group === 'prayers')).toHaveLength(5);
    expect(WORSHIP_DEFAULTS.find(d => d.seedKey === 'wFastMonThu')!.days).toEqual([1, 4]);
  });
  it('seeds exactly once and never resurrects a deleted default', async () => {
    await ensureWorshipDefaults(k => k);
    await ensureWorshipDefaults(k => k);
    const seeded = (await repos.habits.list()).filter(isWorship);
    expect(seeded).toHaveLength(WORSHIP_DEFAULTS.length);
    await repos.habits.remove(seeded[0].id);
    await ensureWorshipDefaults(k => k);
    expect((await repos.habits.list()).filter(isWorship)).toHaveLength(WORSHIP_DEFAULTS.length - 1);
  });
});

describe('worship grouping and titles', () => {
  const mk = (p: Partial<Habit>): Habit => ({
    id: Math.random().toString(), createdAt: 1, updatedAt: 1, title: 'x', days: [0], tagIds: [], category: 'worship', ...p,
  });
  it('groups in display order, unknown groups go to other', () => {
    const g = groupWorship([mk({ group: 'fasting' }), mk({ group: 'prayers' }), mk({ group: 'bogus' }), mk({})]);
    expect(g.map(([k]) => k)).toEqual(['prayers', 'fasting', 'other']);
    expect(g[2][1]).toHaveLength(2);
  });
  it('seeded items show the translated label until renamed', () => {
    const t = (k: string) => 'T:' + k;
    expect(habitTitle(mk({ seedKey: 'wFajr' }), t as never)).toBe('T:wFajr');
    expect(habitTitle(mk({ title: 'mine' }), t as never)).toBe('mine');
  });
  it('backup validation keeps worship fields and rejects a bad category', () => {
    const rec = { id: 'a', createdAt: 1, updatedAt: 1, title: 'x', days: [1], tagIds: [], category: 'worship', group: 'prayers', seedKey: 'wFajr', order: 0 };
    expect(sanitizeRecord('habits', rec, { strict: true })).toMatchObject({ category: 'worship', seedKey: 'wFajr' });
    expect(sanitizeRecord('habits', { ...rec, category: 'nope' }, { strict: true })).toBeNull();
  });
});
