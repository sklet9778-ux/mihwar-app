import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { addDays, format } from 'date-fns';
import { db, initDb, isQuotaError, restoreLatestSnapshot } from '../src/db/db';
import { repos, TRASH_SETS, saveDashboard } from '../src/db/repo';
import { addLink } from '../src/db/links';
import { exportAll, importMerge, validateDetailed } from '../src/db/backup';
import { buildSnapshot, mergeRemote, resolveConflict } from '../src/sync/merge';
import { sortDriveFiles, dedupeConflicts } from '../src/sync/drive';
import { nextDue, withAnchor } from '../src/domain/recurrence';
import { goalProgress } from '../src/domain/progress';
import { toggleTask } from '../src/features/tasks/logic';
import { toggleHabitDay, doneDates } from '../src/features/habits/logic';
import { cappedElapsedSec, MAX_SESSION_SEC, useTimer } from '../src/features/time/timerStore';

beforeEach(async () => { await initDb(); for (const t of db.tables) await t.clear(); });
const day = (offset: number) => format(addDays(new Date(), offset), 'yyyy-MM-dd');
const backupFile = (data: Record<string, any[]>, extra: any = {}) =>
  ({ app: 'mihwar', format: 1, schemaVersion: db.verno, exportedAt: Date.now(), data, ...extra });

describe('recurrence catch-up + anchor', () => {
  it('overdue daily/weekly catch up to next future date in one step', () => {
    const today = new Date('2026-12-19T12:00:00');
    expect(nextDue('FREQ=DAILY', '2026-12-01', today)).toBe('2026-12-20');
    expect(nextDue('FREQ=WEEKLY', '2026-12-05', today)).toBe('2026-12-26'); // same weekday
    expect(nextDue('FREQ=DAILY;INTERVAL=3', '2026-12-10', today)).toBe('2026-12-22');
  });
  it('monthly anchor day preserved Jan31 -> Feb28 -> Mar31', () => {
    const rule = withAnchor('FREQ=MONTHLY', '2026-01-31');
    expect(rule).toContain('ANCHOR=31');
    expect(nextDue(rule, '2026-01-31', new Date('2026-01-31T12:00:00'))).toBe('2026-02-28');
    expect(nextDue(rule, '2026-02-28', new Date('2026-02-28T12:00:00'))).toBe('2026-03-31');
  });
  it('yearly leap anchor Feb29 -> Feb28 -> Feb29', () => {
    expect(nextDue('FREQ=YEARLY;ANCHOR=29', '2024-02-29', new Date('2024-02-29T12:00:00'))).toBe('2025-02-28');
    expect(nextDue('FREQ=YEARLY;ANCHOR=29', '2027-02-28', new Date('2027-02-28T12:00:00'))).toBe('2028-02-29');
  });
});

describe('recurring tasks', () => {
  it('next occurrence keeps reminder, start offset, parent; recomplete does not duplicate', async () => {
    const parent = await repos.tasks.create({ title: 'p', priority: 'low', status: 'todo', tagIds: [], order: 0 });
    const x = await repos.tasks.create({ title: 'r', priority: 'high', status: 'todo', tagIds: [], order: 0, startDate: day(0), dueDate: day(2), rrule: 'FREQ=WEEKLY', parentTaskId: parent.id });
    const fireAt = Date.now() + 86_400_000;
    await repos.reminders.create({ entityType: 'task', entityId: x.id, title: 'r', fireAt, enabled: true, syncedToServer: false });
    expect(await toggleTask(x)).toBe(true);
    const next = (await repos.tasks.list()).find(t => t.recurrenceOf === x.id)!;
    expect(next.dueDate).toBe(day(9)); expect(next.startDate).toBe(day(7)); expect(next.parentTaskId).toBe(parent.id);
    const rem = (await repos.reminders.list()).find(r => r.entityId === next.id)!;
    expect(rem.fireAt).toBe(fireAt + 7 * 86_400_000);
    // uncomplete + recomplete: no second successor
    await toggleTask((await repos.tasks.get(x.id))!);
    expect(await toggleTask((await repos.tasks.get(x.id))!)).toBe(false);
    expect((await repos.tasks.list()).filter(t => t.recurrenceOf === x.id)).toHaveLength(1);
  });
  it('stale double-tap completes once; overdue daily lands tomorrow', async () => {
    const x = await repos.tasks.create({ title: 'r', priority: 'low', status: 'todo', tagIds: [], order: 0, dueDate: day(-20), rrule: 'FREQ=DAILY' });
    const results = await Promise.all([toggleTask(x), toggleTask(x)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const next = (await repos.tasks.list()).find(t => t.recurrenceOf === x.id)!;
    expect(next.dueDate).toBe(day(1));
    expect((await repos.tasks.get(x.id))!.status).toBe('done');
  });
});

describe('merge conflicts', () => {
  it('delete-vs-edit (remote tombstone) surfaces conflict, keeps local; keep-local then stale tombstone ignored', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    await repos.goals.update(g.id, { title: 'edited' });
    const tb = { id: g.id, table: 'goals', deletedAt: Date.now() };
    const r = await mergeRemote({ data: { tombstones: [tb] } }, g.updatedAt - 1);
    expect(r.deleted).toBe(0); expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0].kind).toBe('delete-edit'); expect(r.conflicts[0].remote).toBeNull();
    expect((await repos.goals.get(g.id))!.title).toBe('edited');
    expect((await resolveConflict(r.conflicts[0], 'local')).applied).toBe(true);
    const r2 = await mergeRemote({ data: { tombstones: [tb] } }, Date.now() + 1000);
    expect(r2.conflicts).toHaveLength(0); expect(await repos.goals.get(g.id)).toBeTruthy();
  });
  it('delete-vs-edit (local tombstone) surfaces conflict; keep-remote resurrects', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    await repos.goals.purge(g.id);
    const r = await mergeRemote({ data: { goals: [{ ...g, title: 'remote edit', updatedAt: Date.now() }] } }, g.updatedAt - 1);
    expect(r.conflicts).toHaveLength(1); expect(r.conflicts[0].local).toBeNull();
    expect(await repos.goals.get(g.id)).toBeUndefined();
    expect((await resolveConflict(r.conflicts[0], 'remote')).applied).toBe(true);
    expect((await repos.goals.get(g.id))!.title).toBe('remote edit');
    expect(await db.table('tombstones').get(g.id)).toBeUndefined();
  });
  it('resolve keep-remote does not overwrite edits made after detection', async () => {
    const g = await repos.goals.create({ title: 'a', period: 'year', tagIds: [] });
    await repos.goals.update(g.id, { title: 'local' });
    const r = await mergeRemote({ data: { goals: [{ ...g, title: 'remote', updatedAt: Date.now() + 5000 }] } }, 0);
    expect(r.conflicts).toHaveLength(1);
    await db.table('goals').update(g.id, { title: 'newer local', updatedAt: r.conflicts[0].local.updatedAt + 1000 });
    const res = await resolveConflict(r.conflicts[0], 'remote');
    expect(res.applied).toBe(false); expect(res.stale).toBe(true);
    expect((await repos.goals.get(g.id))!.title).toBe('newer local');
    // keep-local preserves the newer edit too
    expect((await resolveConflict(res.conflict!, 'local')).applied).toBe(true);
    expect((await repos.goals.get(g.id))!.title).toBe('newer local');
  });
  it('far-future updatedAt is clamped, equal timestamps tie-break deterministically', async () => {
    const g = await repos.goals.create({ title: 'aaa', period: 'year', tagIds: [] });
    const r = await mergeRemote({ data: { goals: [{ ...g, title: 'remote', updatedAt: Date.now() + 365 * 86_400_000 }] } }, g.updatedAt);
    expect(r.updated).toBe(1);
    expect((await repos.goals.get(g.id))!.updatedAt).toBeLessThan(Date.now() + 60_000);
    const cur = (await repos.goals.get(g.id))!;
    await db.table('goals').put({ ...cur, title: 'aaa' });
    const r2 = await mergeRemote({ data: { goals: [{ ...cur, title: 'zzz' }] } }, cur.updatedAt);
    expect(r2.updated).toBe(1); expect((await repos.goals.get(g.id))!.title).toBe('zzz');
  });
  it('settings whitelist + dashboard order sync; secret settings rejected', async () => {
    await db.table('settings').put({ key: 'dashboardOrder', value: ['tasks'], updatedAt: 1000 });
    await db.table('settings').put({ key: 'drive', value: { clientId: 'secret' }, updatedAt: 1000 });
    await saveDashboard([{ id: 'w1', type: 'tasks', order: 0, visible: true }]);
    const snap = await buildSnapshot();
    expect(snap.data.settings.map((s: any) => s.key)).toEqual(['dashboardOrder']);
    expect(snap.data.dashboard[0].updatedAt).toBeTypeOf('number');
    const r = await mergeRemote({ data: {
      settings: [{ key: 'drive', value: { clientId: 'hijack' }, updatedAt: Date.now() + 1000 },
                 { key: 'dashboardOrder', value: ['goals'], updatedAt: Date.now() + 1000 }],
      dashboard: [{ id: 'w1', type: 'tasks', order: 5, visible: false, updatedAt: Date.now() + 1000 }],
    } }, Date.now() + 2000);
    expect(r.rejected).toBe(1);
    expect((await db.table('settings').get('drive')).value.clientId).toBe('secret');
    expect((await db.table('settings').get('dashboardOrder')).value).toEqual(['goals']);
    expect((await db.table('dashboard').get('w1')).order).toBe(5);
  });
  it('attachments sync when small, omitted (counted) when over cap', async () => {
    await db.table('attachments').add({ id: 'a1', name: 'f.pdf', mime: 'application/pdf', size: 3, blob: new Blob(['abc']) });
    const snap = await buildSnapshot();
    expect(snap.attachments).toHaveLength(1);
    await db.table('attachments').clear();
    expect((await mergeRemote(snap, 0)).attachmentsAdded).toBe(1);
    await db.table('attachments').add({ id: 'big', name: 'b.pdf', mime: 'application/pdf', size: 20_000_000, blob: new Blob(['x']) });
    const snap2 = await buildSnapshot();
    expect(snap2.attachments).toBeUndefined(); expect(snap2.attachmentsOmitted).toBe(2);
  });
});

describe('backup validation', () => {
  it('rejects bad types / far-future, strips unknown fields, dedupes by newest', async () => {
    const base = { id: 't1', createdAt: 1000, title: 'ok', priority: 'low', status: 'todo', tagIds: [], order: 0, evil: 'x' };
    const r = await importMerge(backupFile({ tasks: [
      { ...base, updatedAt: 2000 },
      { ...base, title: 'older', updatedAt: 1500 },
      { ...base, id: 't2', title: 42, updatedAt: 2000 },
      { ...base, id: 't3', updatedAt: Date.now() + 365 * 86_400_000 },
      { ...base, id: 't4', status: 'bogus', updatedAt: 2000 },
    ] }));
    expect(r.added).toBe(1); expect(r.rejected).toBe(3);
    const t1 = (await repos.tasks.get('t1'))! as any;
    expect(t1.title).toBe('ok'); expect(t1.evil).toBeUndefined();
  });
  it('planted tombstone cannot delete local data; secret settings not imported', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    const r = await importMerge(backupFile({
      tombstones: [{ id: g.id, table: 'goals', deletedAt: Date.now() }],
      settings: [
        { key: 'drive', value: { clientId: 'hijack' }, updatedAt: Date.now() },
        { key: 'push', value: { device: 'hijack' }, updatedAt: Date.now() },
        { key: 'dashboardOrder', value: ['tasks'], updatedAt: Date.now() },
      ],
    }));
    expect(await repos.goals.get(g.id)).toBeTruthy();
    expect(await db.table('settings').get('drive')).toBeUndefined();
    expect(await db.table('settings').get('push')).toBeUndefined();
    expect((await db.table('settings').get('dashboardOrder')).value).toEqual(['tasks']);
    expect(r.rejected).toBeGreaterThanOrEqual(3);
  });
  it('export includes attachments by default and excludes secret settings', async () => {
    await db.table('attachments').add({ id: 'a1', name: 'f.pdf', mime: 'application/pdf', size: 3, blob: new Blob(['abc']) });
    await db.table('settings').put({ key: 'push', value: { device: 'secret' }, updatedAt: 1 });
    const f = await exportAll();
    expect(f.attachments).toHaveLength(1);
    expect(f.data.settings).toEqual([]);
    expect(validateDetailed({ ...f, exportedAt: Date.now() + 365 * 86_400_000 }).length).toBeGreaterThan(0);
    expect(validateDetailed({ ...f, schemaVersion: 999 }).length).toBeGreaterThan(0);
  });
});

describe('repo purge / trash / restore', () => {
  it('purge cleans children, attachments, reminders, links; detaches history/sections/tags', async () => {
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    const m = await repos.milestones.create({ goalId: g.id, title: 'm', done: false, order: 0 });
    const a = await repos.achievements.create({ goalId: g.id, text: 'a', date: day(0) });
    await repos.goals.purge(g.id);
    expect(await repos.milestones.get(m.id)).toBeUndefined();
    expect(await repos.achievements.get(a.id)).toBeUndefined();
    expect(await db.table('tombstones').get(m.id)).toBeTruthy();

    await db.table('attachments').add({ id: 'att1', name: 'f.pdf', mime: 'application/pdf', size: 1, blob: new Blob(['x']) });
    const lib = await repos.library.create({ kind: 'pdf', title: 'l', status: 'new', tagIds: [], attachmentId: 'att1' });
    await repos.library.purge(lib.id);
    expect(await db.table('attachments').get('att1')).toBeUndefined();

    const sec = await repos.sections.create({ name: 's', order: 0 });
    const tag = await repos.tags.create({ name: 't' });
    const parent = await repos.tasks.create({ title: 'p', priority: 'low', status: 'todo', tagIds: [tag.id], order: 0, sectionId: sec.id });
    const child = await repos.tasks.create({ title: 'c', priority: 'low', status: 'todo', tagIds: [], order: 0, parentTaskId: parent.id });
    const rem = await repos.reminders.create({ entityType: 'task', entityId: parent.id, title: 'p', fireAt: Date.now(), enabled: true, syncedToServer: false });
    const sess = await repos.timeSessions.create({ kind: 'focus', startedAt: Date.now(), seconds: 60, taskId: parent.id });
    await repos.tasks.purge(parent.id);
    expect(await repos.tasks.get(child.id)).toBeUndefined();
    expect(await repos.reminders.get(rem.id)).toBeUndefined();
    expect((await repos.timeSessions.get(sess.id))!.taskId).toBeNull();
    await repos.sections.purge(sec.id); await repos.tags.purge(tag.id);
  });
  it('restore returns archived+deleted item to active; trash sets cover all types', async () => {
    const keys = TRASH_SETS.map(s => s.key);
    for (const k of ['milestones', 'achievements', 'lessons', 'timeSessions', 'courses', 'habitLogs']) expect(keys).toContain(k);
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    const m = await repos.milestones.create({ goalId: g.id, title: 'm', done: false, order: 0 });
    await repos.milestones.archive(m.id); await repos.milestones.remove(m.id);
    const set = TRASH_SETS.find(s => s.key === 'milestones')!;
    expect(await set.repo.list({ deleted: true })).toHaveLength(1);
    await set.repo.restore(m.id);
    expect(await repos.milestones.list()).toHaveLength(1); // active again, not archived
  });
});

describe('double-tap guards', () => {
  it('concurrent habit toggles create one row; concurrent links create one row', async () => {
    const h = await repos.habits.create({ title: 'h', days: [1], tagIds: [] });
    await Promise.all([toggleHabitDay(h.id, day(0)), toggleHabitDay(h.id, day(0))]);
    expect(await db.table('habitLogs').count()).toBe(1);
    expect((await doneDates(h.id)).size).toBe(0); // on then off, serialized
    const t = await repos.tasks.create({ title: 't', priority: 'low', status: 'todo', tagIds: [], order: 0 });
    const g = await repos.goals.create({ title: 'g', period: 'year', tagIds: [] });
    await Promise.all([addLink({ type: 'task', id: t.id }, { type: 'goal', id: g.id }),
                       addLink({ type: 'goal', id: g.id }, { type: 'task', id: t.id }),
                       addLink({ type: 'task', id: t.id }, { type: 'goal', id: g.id })]);
    expect(await db.table('links').count()).toBe(1);
  });
});

describe('progress + timer + drive helpers + db recovery', () => {
  it('progress NaN/Infinity guards', () => {
    expect(goalProgress({ manual: NaN, milestones: [{ done: true }], linkedTasks: [] })).toBe(100);
    expect(goalProgress({ manual: Infinity, milestones: [], linkedTasks: [] })).toBe(0);
    expect(goalProgress({ manual: -Infinity, milestones: [{ done: false }], linkedTasks: [] })).toBe(0);
    expect(goalProgress({ manual: 42.6, milestones: [], linkedTasks: [] })).toBe(43);
  });
  it('timer cap: elapsed clamped at 12h, finish records capped session', async () => {
    expect(cappedElapsedSec(0, Date.now() - 48 * 3600_000, false)).toBe(MAX_SESSION_SEC);
    expect(cappedElapsedSec(3600_000, null, true)).toBe(3600);
    expect(cappedElapsedSec(0, Date.now() + 60_000, false)).toBe(0); // clock skew
    useTimer.setState({ running: true, paused: true, startedAt: Date.now() - 48 * 3600_000, accMs: 48 * 3600_000, resumedAt: null, kind: 'focus', activity: '', taskId: null, targetSec: null });
    expect(await useTimer.getState().finish()).toBe(MAX_SESSION_SEC);
    expect((await repos.timeSessions.list())[0].seconds).toBe(MAX_SESSION_SEC);
    expect(await useTimer.getState().finish()).toBe(0); // double-finish guard
  });
  it('drive duplicate choice deterministic; conflicts deduped', () => {
    const files = sortDriveFiles([
      { id: 'b', modifiedTime: '2026-01-01T00:00:00Z' },
      { id: 'a', modifiedTime: '2026-01-02T00:00:00Z' },
      { id: 'c', modifiedTime: '2026-01-02T00:00:00Z' },
    ]);
    expect(files.map(f => f.id)).toEqual(['a', 'c', 'b']);
    const c1 = { table: 'goals', id: '1', local: { title: 'old' }, remote: null };
    const c2 = { table: 'goals', id: '1', local: { title: 'new' }, remote: null };
    expect(dedupeConflicts([c1], [c2])).toEqual([c2]);
  });
  it('quota detection; snapshot restore reports false when none exists', async () => {
    expect(isQuotaError(Object.assign(new Error('x'), { name: 'QuotaExceededError' }))).toBe(true);
    expect(isQuotaError(new Error('nope'))).toBe(false);
    expect(await restoreLatestSnapshot()).toBe(false);
  });
});
