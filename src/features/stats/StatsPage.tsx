import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format, startOfDay, subDays } from 'date-fns';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { BackBar, Loading } from '../../ui/Bits';
import { computeProgress } from '../goals/progress';

export function StatsPage() {
  const t = useT(); const [tab, setTab] = useState<'day' | 'weekR' | 'monthR'>('weekR');
  const n = tab === 'day' ? 1 : tab === 'weekR' ? 7 : 30;
  const d = useLiveQuery(async () => {
    const start = startOfDay(subDays(new Date(), n - 1)).getTime();
    const [tasks, sessions, habits, goals, projects, skills] = await Promise.all([repos.tasks.list(), repos.timeSessions.list(), repos.habits.list(), repos.goals.list(), repos.projects.list(), repos.skills.list()]);
    const logs = await db.table('habitLogs').filter(l => !l.deletedAt).toArray(); const logSet = new Set(logs.map(l => l.habitId + '|' + l.date));
    const lessons = await db.table('lessons').filter(l => !l.deletedAt && l.done).count();
    let tot = 0, done = 0;
    for (let i = 0; i < n; i++) { const day = addDays(new Date(start), i); const k = format(day, 'yyyy-MM-dd');
      for (const h of habits) if (h.days.includes(day.getDay()) && day.getTime() >= startOfDay(h.createdAt).getTime()) { tot++; if (logSet.has(h.id + '|' + k)) done++; } }
    const gp = await Promise.all(goals.map(g => computeProgress('goal', g.id, g.manualProgress)));
    const perDay = Array.from({ length: 7 }, (_, i) => { const day = startOfDay(subDays(new Date(), 6 - i)).getTime(); return { d: day, c: tasks.filter(x => x.completedAt && x.completedAt >= day && x.completedAt < day + 864e5).length }; });
    return {
      completed: tasks.filter(x => x.completedAt && x.completedAt >= start).length, remaining: tasks.filter(x => x.status !== 'done').length,
      seconds: sessions.filter(s => s.startedAt >= start).reduce((a, s) => a + s.seconds, 0), rate: tot ? Math.round(100 * done / tot) : 0,
      goalsAvg: gp.length ? Math.round(gp.reduce((a, b) => a + b, 0) / gp.length) : 0, projects: projects.filter(p => p.status === 'active').length,
      lessons, skillHours: skills.reduce((a, s) => a + s.trainingSeconds, 0) / 3600, perDay,
    };
  }, [n]);
  const cards: [string, string | number][] = d ? [[t('tasksCompleted'), d.completed], [t('tasksRemaining'), d.remaining], [t('timeSpent'), Math.round(d.seconds / 60) + ' ' + t('minutesTotal')],
    [t('habitsRate'), d.rate + '%'], [t('goalsAvg'), d.goalsAvg + '%'], [t('projectsActive'), d.projects], [t('lessonsFinished'), d.lessons], [t('skillHours'), d.skillHours.toFixed(1)]] : [];
  const max = Math.max(1, ...(d?.perDay.map(x => x.c) ?? [1]));
  return (<>
    <BackBar title={t('stats')} />
    <div className="tabs">{(['day', 'weekR', 'monthR'] as const).map(k => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k)}</button>)}</div>
    {d === undefined && <Loading />}
    <div className="stats" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>{cards.map(([l, v]) => <div key={l} className="card stat"><b>{v}</b><span>{l}</span></div>)}</div>
    {d && <div className="card"><strong>{t('perDay')}</strong><div className="chart" style={{ marginTop: 12 }}>{d.perDay.map(x => (<div key={x.d} className="col"><div style={{ height: (x.c / max) * 80 + 2 }} /><small>{format(x.d, 'd')}</small></div>))}</div></div>}
  </>);
}
