import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Circle, CheckCircle2, Repeat, Flame } from 'lucide-react';
import { format } from 'date-fns';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { streaks } from '../../domain/streak';
import { doneDates, toggleHabitDay } from './logic';
import { BackBar, Loading } from '../../ui/Bits';
import { attempt } from '../../ui/store';
import type { Habit } from '../../db/schema';

const today = () => format(new Date(), 'yyyy-MM-dd');

function HabitRow({ h }: { h: Habit }) {
  const t = useT(); const nav = useNavigate();
  const done = useLiveQuery(() => doneDates(h.id), [h.id]) ?? new Set<string>();
  const td = today(); const scheduled = h.days.includes(new Date().getDay());
  const s = streaks(h.days, done, new Date());
  return (
    <div className={'card row' + (done.has(td) ? ' done' : '')}>
      <button className="check" disabled={!scheduled} style={{ opacity: scheduled ? 1 : .35 }} onClick={() => attempt(() => toggleHabitDay(h.id, td))} aria-label={t('toggleDone')}>
        {done.has(td) ? <CheckCircle2 /> : <Circle />}</button>
      <button className="t" onClick={() => nav('/habits/' + h.id)}>
        <strong>{h.title}</strong><small>{scheduled ? (h.time ?? '') : t('notScheduled')}</small></button>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--pink-ink)' }}><Flame size={16} />{s.current}</span>
    </div>
  );
}

export function HabitsPage() {
  const t = useT(); const { editHabit } = useUI();
  const habits = useLiveQuery(() => repos.habits.list(), []);
  return (
    <>
      <BackBar title={t('habits')} />
      {habits === undefined ? <Loading /> : habits.length === 0 ? (
        <div className="empty"><Repeat size={40} strokeWidth={1.5} /><h3>{t('noHabits')}</h3><p>{t('noHabitsHint')}</p>
          <button className="btn" onClick={() => editHabit('new')}>{t('newHabit')}</button></div>
      ) : (<div className="list">{habits.map(h => <HabitRow key={h.id} h={h} />)}</div>)}
    </>
  );
}
