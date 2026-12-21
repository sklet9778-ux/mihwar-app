import { db } from '../../db/db';
import { repos } from '../../db/repo';
import type { Habit } from '../../db/schema';
import type { Key } from '../../i18n/i18n';

/**
 * Worship items are habits with category='worship', so they reuse the same
 * logs, streaks, trash, backup and sync infrastructure as habits.
 * Seeded defaults carry a seedKey: the UI shows the translated label until
 * the user renames the item (renaming clears seedKey in the sheet).
 */
export const WORSHIP_GROUPS = ['prayers', 'adhkar', 'quran', 'nawafil', 'fasting', 'other'] as const;
export type WorshipGroup = (typeof WORSHIP_GROUPS)[number];
export const GROUP_LABEL: Record<WorshipGroup, Key> = {
  prayers: 'groupPrayers', adhkar: 'groupAdhkar', quran: 'groupQuran',
  nawafil: 'groupNawafil', fasting: 'groupFasting', other: 'groupOther',
};

const DAILY = [0, 1, 2, 3, 4, 5, 6];
export interface WorshipDefault { seedKey: Key; group: WorshipGroup; days: number[] }
export const WORSHIP_DEFAULTS: WorshipDefault[] = [
  { seedKey: 'wFajr', group: 'prayers', days: DAILY },
  { seedKey: 'wDhuhr', group: 'prayers', days: DAILY },
  { seedKey: 'wAsr', group: 'prayers', days: DAILY },
  { seedKey: 'wMaghrib', group: 'prayers', days: DAILY },
  { seedKey: 'wIsha', group: 'prayers', days: DAILY },
  { seedKey: 'wAdhkarMorning', group: 'adhkar', days: DAILY },
  { seedKey: 'wAdhkarEvening', group: 'adhkar', days: DAILY },
  { seedKey: 'wQuranWird', group: 'quran', days: DAILY },
  { seedKey: 'wQuranReview', group: 'quran', days: DAILY },
  { seedKey: 'wSunan', group: 'nawafil', days: DAILY },
  { seedKey: 'wQiyam', group: 'nawafil', days: DAILY },
  { seedKey: 'wFastMonThu', group: 'fasting', days: [1, 4] },
];

/** Display title: translated seed label until renamed, else the stored title. */
export function habitTitle(h: Habit, t: (k: Key) => string): string {
  return h.seedKey ? t(h.seedKey as Key) : h.title;
}

export const isWorship = (h: Habit) => h.category === 'worship';

/** Group worship items in display order; unknown groups fall into 'other'. */
export function groupWorship(items: Habit[]): [WorshipGroup, Habit[]][] {
  const by = new Map<WorshipGroup, Habit[]>();
  for (const h of [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt)) {
    const g = (WORSHIP_GROUPS as readonly string[]).includes(h.group ?? '') ? (h.group as WorshipGroup) : 'other';
    by.set(g, [...(by.get(g) ?? []), h]);
  }
  return WORSHIP_GROUPS.filter(g => by.has(g)).map(g => [g, by.get(g)!]);
}

const SEED_SETTING = 'worshipSeededV1';
let seeding: Promise<void> | null = null;

/**
 * Seed the default worship items exactly once. The flag lives in settings
 * (synced), so deleting a default never brings it back, and a second device
 * that already received the items via sync does not duplicate them.
 */
export function ensureWorshipDefaults(titleFor: (k: Key) => string): Promise<void> {
  seeding ??= (async () => {
    const flag = await db.table('settings').get(SEED_SETTING);
    if (flag?.value) return;
    const existing = await db.table<Habit>('habits').toArray();
    const have = new Set(existing.map(h => h.seedKey).filter(Boolean));
    for (const [i, d] of WORSHIP_DEFAULTS.entries()) {
      if (have.has(d.seedKey)) continue;
      await repos.habits.create({
        title: titleFor(d.seedKey), days: d.days, tagIds: [],
        category: 'worship', group: d.group, seedKey: d.seedKey, order: i,
      });
    }
    await db.table('settings').put({ key: SEED_SETTING, value: true, updatedAt: Date.now() });
  })().catch(e => { seeding = null; throw e; });
  return seeding;
}
