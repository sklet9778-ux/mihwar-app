import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Play, Pause, Square, Trash2 } from 'lucide-react';
import { format, startOfDay, subDays } from 'date-fns';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Empty, Loading } from '../../ui/Bits';
import { useTimer } from './timerStore';

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function TimerTab() {
  const t = useT(); const { showToast } = useUI(); const tm = useTimer();
  const tasks = useLiveQuery(() => repos.tasks.list(), []) ?? [];
  const [mode, setMode] = useState<'focus' | 'custom'>('focus'); const [min, setMin] = useState('25');
  const [act, setAct] = useState(''); const [task, setTask] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 500); return () => clearInterval(i); }, []);
  const el = tm.elapsedSec(); const left = tm.targetSec ? Math.max(0, tm.targetSec - el) : el;
  return (
    <>
      <div className="card" style={{ textAlign: 'center', padding: 32 }}>
        <div style={{ fontSize: 56, fontWeight: 600, color: 'var(--pink-ink)', fontVariantNumeric: 'tabular-nums' }}>{mmss(tm.running ? left : Number(min || 0) * 60)}</div>
        {tm.running && (tm.activity || tm.taskId) && <p className="sub">{tm.activity}</p>}
      </div>
      {!tm.running ? (
        <div style={{ marginTop: 16 }}>
          <div className="tabs">
            <button className={'chip' + (mode === 'focus' ? ' on' : '')} onClick={() => { setMode('focus'); setMin('25'); }}>{t('focusMode')}</button>
            <button className={'chip' + (mode === 'custom' ? ' on' : '')} onClick={() => setMode('custom')}>{t('customMode')}</button>
          </div>
          <label className="field"><span>{t('minutes')}</span><input className="input" type="number" min="1" inputMode="numeric" value={min} onChange={e => setMin(e.target.value)} /></label>
          <label className="field"><span>{t('activity')}</span><input className="input" value={act} onChange={e => setAct(e.target.value)} /></label>
          <label className="field"><span>{t('task')}</span><select className="input" value={task} onChange={e => setTask(e.target.value)}>
            <option value="">{t('withoutTask')}</option>{tasks.filter(x => x.status !== 'done').map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
          <button className="btn" style={{ width: '100%' }} disabled={!(Number(min) > 0)} onClick={() => tm.start({ targetSec: Number(min) * 60, kind: mode, activity: act || (tasks.find(x => x.id === task)?.title ?? ''), taskId: task || null })}><Play size={16} /> {t('start')}</button>
        </div>
      ) : (
        <div className="actions" style={{ marginTop: 16, justifyContent: 'center' }}>
          {tm.paused ? <button className="btn" onClick={tm.resume}><Play size={16} /> {t('resume')}</button> : <button className="btn ghost" onClick={tm.pause}><Pause size={16} /> {t('pause')}</button>}
          <button className="btn" onClick={() => attempt(async () => { await tm.finish(); showToast(t('sessionSaved')); })}><Square size={16} /> {t('finish')}</button>
        </div>
      )}
    </>
  );
}
function LogTab() {
  const t = useT(); const { showToast } = useUI();
  const listQ = useLiveQuery(() => repos.timeSessions.list(), []);
  if (listQ === undefined) return <Loading />;
  const list = [...listQ].sort((a, b) => b.startedAt - a.startedAt);
  if (!list.length) return <Empty icon={null} title={t('noSessions')} />;
  return (<div className="list" style={{ marginTop: 0 }}>{list.map(s => (
    <div key={s.id} className="card row"><div className="t"><strong>{s.activity || t('noActivity')}</strong><small>{format(s.startedAt, 'yyyy-MM-dd HH:mm')}</small></div>
      <span>{Math.round(s.seconds / 60)} {t('minutesTotal')}</span>
      <button className="check" aria-label={t('delete')} onClick={() => attempt(async () => { await repos.timeSessions.remove(s.id); showToast(t('itemDeleted'), () => attempt(() => repos.timeSessions.restore(s.id))); })}><Trash2 size={18} /></button></div>))}</div>);
}
function ReportsTab() {
  const t = useT(); const list = useLiveQuery(() => repos.timeSessions.list(), []) ?? [];
  const day = (i: number) => startOfDay(subDays(new Date(), i)).getTime();
  const sum = (from: number, to = Infinity) => list.filter(s => s.startedAt >= from && s.startedAt < to).reduce((a, s) => a + s.seconds, 0);
  const days = Array.from({ length: 7 }, (_, i) => 6 - i).map(i => ({ d: subDays(new Date(), i), sec: sum(day(i), i === 0 ? Infinity : day(i - 1)) }));
  const max = Math.max(1, ...days.map(x => x.sec));
  const by: Record<string, number> = {}; list.filter(s => s.startedAt >= day(6)).forEach(s => { const k = s.activity || t('noActivity'); by[k] = (by[k] ?? 0) + s.seconds; });
  return (
    <>
      <div className="stats" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
        <div className="card stat"><b>{Math.round(sum(day(0)) / 60)}</b><span>{t('todayTotal')} ({t('minutesTotal')})</span></div>
        <div className="card stat"><b>{Math.round(sum(day(6)) / 60)}</b><span>{t('weekTotal')} ({t('minutesTotal')})</span></div>
      </div>
      <div className="card"><div className="chart">{days.map(x => (<div key={+x.d} className="col"><div style={{ height: (x.sec / max) * 80 + 2 }} /><small>{format(x.d, 'd')}</small></div>))}</div></div>
      <h3>{t('byActivity')}</h3>
      <div className="list" style={{ marginTop: 0 }}>{Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => (<div key={k} className="card row"><div className="t"><strong>{k}</strong></div><span>{Math.round(v / 60)} {t('minutesTotal')}</span></div>))}</div>
    </>
  );
}
export function TimePage() {
  const t = useT(); const [tab, setTab] = useState<'timer' | 'sessions' | 'reports'>('timer');
  return (
    <>
      <BackBar title={t('time')} />
      <div className="tabs">{(['timer', 'sessions', 'reports'] as const).map(k => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k)}</button>)}</div>
      {tab === 'timer' ? <TimerTab /> : tab === 'sessions' ? <LogTab /> : <ReportsTab />}
    </>
  );
}
