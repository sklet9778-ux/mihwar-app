import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { Search, SlidersHorizontal, ArrowUp, ArrowDown } from 'lucide-react';
import { db } from '../db/db';
import { repos } from '../db/repo';
import { useLang, useT } from '../i18n/i18n';
import { Sheet } from '../ui/Sheet';
import { Bar, Loading } from '../ui/Bits';
import { attempt } from '../ui/store';
import { useGoalProgress } from './goals/progress';
import type { DashboardWidget, Goal } from '../db/schema';

const TYPES = ['summary', 'worship', 'habits', 'goals', 'upcoming', 'shortcuts'] as const;
const LABEL: Record<string, any> = { summary: 'widgetSummary', habits: 'widgetHabits', worship: 'widgetWorship', goals: 'widgetGoals', upcoming: 'widgetUpcoming', shortcuts: 'widgetShortcuts' };
const td = () => format(new Date(), 'yyyy-MM-dd');

function Summary() {
  const t = useT(); const tasksQ = useLiveQuery(() => repos.tasks.list(), []); const tasks = tasksQ ?? []; const d = td(); const open = tasks.filter(x => x.status !== 'done');
  if (tasksQ === undefined) return <Loading />;
  const c = (v: number, l: string) => <div className="card stat"><b>{v}</b><span>{l}</span></div>;
  return <div className="stats">{c(open.filter(x => x.dueDate === d).length, t('tasksToday'))}{c(open.filter(x => x.dueDate && x.dueDate < d).length, t('tasksOverdue'))}
    {c(tasks.filter(x => x.completedAt && format(x.completedAt, 'yyyy-MM-dd') === d).length, t('tasksDone'))}</div>;
}
function HabitsW() {
  const t = useT();
  const h = useLiveQuery(async () => { const hs = (await repos.habits.list()).filter(x => x.category !== 'worship' && x.days.includes(new Date().getDay()));
    const ids = new Set((await db.table('habitLogs').where('date').equals(td()).filter((l: any) => !l.deletedAt).toArray()).map((l: any) => l.habitId));
    return { total: hs.length, done: hs.filter(x => ids.has(x.id)).length }; }, []);
  if (!h?.total) return null;
  return <Link to="/habits" className="card" style={{ display: 'block', textDecoration: 'none', color: 'inherit', marginBottom: 12 }}><strong>{t('habitsToday')}</strong><span style={{ float: 'inline-end', color: 'var(--pink-ink)', fontWeight: 600 }}>{h.done}/{h.total}</span></Link>;
}
function WorshipW() {
  const t = useT();
  const h = useLiveQuery(async () => { const hs = (await repos.habits.list()).filter(x => x.category === 'worship' && x.days.includes(new Date().getDay()));
    const ids = new Set((await db.table('habitLogs').where('date').equals(td()).filter((l: any) => !l.deletedAt).toArray()).map((l: any) => l.habitId));
    return { total: hs.length, done: hs.filter(x => ids.has(x.id)).length }; }, []);
  if (!h?.total) return null;
  return <Link to="/worship" className="card" style={{ display: 'block', textDecoration: 'none', color: 'inherit', marginBottom: 12 }}><strong>{t('worshipToday')}</strong><span style={{ float: 'inline-end', color: 'var(--pink-ink)', fontWeight: 600 }}>{h.done}/{h.total}</span>
    <div style={{ marginTop: 8 }}><Bar value={Math.round(h.done / h.total * 100)} /></div></Link>;
}
function GoalRow({ g }: { g: Goal }) { const p = useGoalProgress(g); return <Link to={'/goals/' + g.id} style={{ textDecoration: 'none', color: 'inherit', display: 'block', margin: '8px 0' }}><small>{g.title} · {p}%</small><Bar value={p} /></Link>; }
function GoalsW() { const t = useT(); const gs = (useLiveQuery(() => repos.goals.list(), []) ?? []).slice(0, 3); if (!gs.length) return null;
  return <div className="card" style={{ marginBottom: 12 }}><strong>{t('widgetGoals')}</strong>{gs.map(g => <GoalRow key={g.id} g={g} />)}</div>; }
function Upcoming() {
  const t = useT(); const tasksQ = useLiveQuery(() => repos.tasks.list(), []);
  const tasks = (tasksQ ?? []).filter(x => x.status !== 'done' && x.dueDate).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)).slice(0, 5);
  if (tasksQ === undefined) return <div className="card" style={{ marginBottom: 12 }}><strong>{t('widgetUpcoming')}</strong><Loading /></div>;
  return <div className="card" style={{ marginBottom: 12 }}><strong>{t('widgetUpcoming')}</strong>{tasks.length ? tasks.map(x => <div key={x.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}><span>{x.title}</span><small>{x.dueDate}</small></div>) : <p className="sub">{t('nothingUpcoming')}</p>}</div>;
}
function Shortcuts() {
  const t = useT(); const L: [string, string][] = [['/worship', 'worship'], ['/habits', 'habits'], ['/goals', 'goals'], ['/learning', 'learning'], ['/skills', 'skills'], ['/projects', 'projects'], ['/space', 'space'], ['/library', 'library'], ['/time', 'time'], ['/stats', 'stats'], ['/sections', 'sections']];
  return <div className="tabs" style={{ flexWrap: 'wrap', marginBottom: 12 }}>{L.map(([to, k]) => <Link key={to} to={to} className="chip" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>{t(k as any)}</Link>)}</div>;
}
const W: Record<string, () => JSX.Element | null> = { summary: Summary, worship: WorshipW, habits: HabitsW, goals: GoalsW, upcoming: Upcoming, shortcuts: Shortcuts };

export function HomePage() {
  const t = useT(); const lang = useLang(s => s.lang); const nav = useNavigate(); const [cust, setCust] = useState(false);
  const layout = useLiveQuery(async () => { const m = new Map((await db.table<DashboardWidget>('dashboard').toArray()).map(r => [r.type, r]));
    return TYPES.map((type, i) => m.get(type) ?? { id: type, type, order: i, visible: true }).sort((a, b) => a.order - b.order); }, []);
  return (<>
    <div style={{ display: 'flex', alignItems: 'center' }}><h1 style={{ flex: 1 }}>{t('hello')}</h1>
      <button className="check" aria-label={t('search2')} onClick={() => nav('/search')}><Search size={22} /></button>
      <button className="check" aria-label={t('customize')} onClick={() => setCust(true)}><SlidersHorizontal size={22} /></button></div>
    <p className="sub">{format(new Date(), 'EEEE d MMMM yyyy', { locale: lang === 'ar' ? ar : enUS })}</p>
    {layout === undefined ? <Loading /> : layout.filter(w => w.visible).map(w => { const C = W[w.type]; return <C key={w.id} />; })}
    {cust && layout && <Customize initial={layout} onClose={() => setCust(false)} />}
  </>);
}
function Customize({ initial, onClose }: { initial: DashboardWidget[]; onClose: () => void }) {
  const t = useT(); const [rows, setRows] = useState(initial);
  const mv = (i: number, d: number) => { const r = [...rows]; const j = i + d; if (j < 0 || j >= r.length) return; [r[i], r[j]] = [r[j], r[i]]; setRows(r); };
  return (<Sheet title={t('customize')} onClose={onClose}>
    <div className="list" style={{ marginTop: 0 }}>{rows.map((w, i) => (<div key={w.id} className="card row">
      <label className="t" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><input type="checkbox" checked={w.visible} onChange={() => setRows(rows.map(x => x.id === w.id ? { ...x, visible: !x.visible } : x))} /><strong>{t(LABEL[w.type])}</strong></label>
      <button className="check" aria-label={t('moveUp')} onClick={() => mv(i, -1)}><ArrowUp size={16} /></button><button className="check" aria-label={t('moveDown')} onClick={() => mv(i, 1)}><ArrowDown size={16} /></button></div>))}</div>
    <div className="actions" style={{ marginTop: 16 }}><button className="btn" onClick={() => attempt(async () => { await db.table('dashboard').bulkPut(rows.map((r, i) => ({ ...r, order: i, updatedAt: Date.now() }))); onClose(); })}>{t('save')}</button></div>
  </Sheet>);
}
