import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { Pencil, Trash2, Archive } from 'lucide-react';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { streaks } from '../../domain/streak';
import { doneDates, toggleHabitDay } from './logic';
import { BackBar, Gone, Loading } from '../../ui/Bits';
import { LinkedItems } from '../links/LinkedItems';
import { habitTitle, isWorship } from '../worship/logic';

export function HabitDetail() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate(); const { editHabit, showToast } = useUI();
  const h = useLiveQuery(() => repos.habits.get(id), [id]);
  const done = useLiveQuery(() => doneDates(id), [id]) ?? new Set<string>();
  if (h === undefined) return <><BackBar title={t('habits')} /><Loading /></>;
  if (!h || h.deletedAt) return <Gone title={t('habits')} />;
  const s = streaks(h.days, done, new Date());
  const days = Array.from({ length: 28 }, (_, i) => subDays(new Date(), 27 - i));
  const del = () => attempt(async () => { await repos.habits.remove(h.id); showToast(t('itemDeleted'), () => attempt(() => repos.habits.restore(h.id))); nav(-1); });
  return (
    <>
      <BackBar title={habitTitle(h, t)} />
      <div className="stats" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
        <div className="card stat"><b>{s.current}</b><span>{t('streak')}</span></div>
        <div className="card stat"><b>{s.best}</b><span>{t('bestStreak')}</span></div>
      </div>
      <p className="sub">{t('last28')}</p>
      <div className="grid28">
        {days.map(d => { const k = format(d, 'yyyy-MM-dd'); const on = done.has(k); const sch = h.days.includes(d.getDay());
          return <button key={k} className={'dot' + (on ? ' on' : '') + (sch ? ' sch' : '')} onClick={() => attempt(() => toggleHabitDay(h.id, k))} aria-label={k} aria-pressed={on}>{d.getDate()}</button>; })}
      </div>
      <div className="actions" style={{ marginTop: 16, justifyContent: 'flex-start' }}>
        <button className="btn ghost" onClick={() => editHabit(h)}><Pencil size={16} /> {isWorship(h) ? t('editWorship') : t('editHabit')}</button>
        <button className="btn ghost" onClick={() => attempt(async () => { await repos.habits.archive(h.id); showToast(t('archived'), () => attempt(() => repos.habits.unarchive(h.id))); nav(-1); })}><Archive size={16} /> {t('archive')}</button>
        <button className="btn ghost danger" onClick={del}><Trash2 size={16} /> {t('delete')}</button>
      </div>
      <LinkedItems me={{ type: 'habit', id: h.id }} />
    </>
  );
}
