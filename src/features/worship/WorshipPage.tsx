import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MoonStar, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Loading } from '../../ui/Bits';
import { HabitRow } from '../habits/HabitsPage';
import { ensureWorshipDefaults, groupWorship, isWorship, GROUP_LABEL } from './logic';
import type { HabitLog } from '../../db/schema';

export function WorshipPage() {
  const t = useT(); const { editHabit } = useUI();
  useEffect(() => { attempt(() => ensureWorshipDefaults(k => t(k))); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const data = useLiveQuery(async () => {
    const items = (await repos.habits.list()).filter(isWorship);
    const td = format(new Date(), 'yyyy-MM-dd');
    const doneIds = new Set((await db.table<HabitLog>('habitLogs').where('date').equals(td).filter(l => !l.deletedAt).toArray()).map(l => l.habitId));
    const scheduled = items.filter(h => h.days.includes(new Date().getDay()));
    return { items, done: scheduled.filter(h => doneIds.has(h.id)).length, total: scheduled.length };
  }, []);
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center' }}><div style={{ flex: 1 }}><BackBar title={t('worship')} /></div>
        <button className="check" aria-label={t('newWorship')} onClick={() => editHabit('new-worship')}><Plus size={22} /></button></div>
      <p className="sub">{t('worshipHint')}</p>
      {data === undefined ? <Loading /> : data.items.length === 0 ? (
        <div className="empty"><MoonStar size={40} strokeWidth={1.5} /><h3>{t('noWorship')}</h3><p>{t('noWorshipHint')}</p>
          <button className="btn" onClick={() => editHabit('new-worship')}>{t('newWorship')}</button></div>
      ) : (<>
        {data.total > 0 && <div className="card" style={{ marginBottom: 12 }}>
          <strong>{t('worshipToday')}</strong>
          <span style={{ float: 'inline-end', color: 'var(--pink-ink)', fontWeight: 600 }}>{data.done}/{data.total}</span>
          <div style={{ marginTop: 8 }}><Bar value={Math.round(data.done / data.total * 100)} /></div>
        </div>}
        {groupWorship(data.items).map(([g, items]) => (
          <section key={g}>
            <h3 style={{ margin: '20px 0 4px' }}>{t(GROUP_LABEL[g])}</h3>
            <div className="list">{items.map(h => <HabitRow key={h.id} h={h} detailBase="/worship/" />)}</div>
          </section>
        ))}
      </>)}
    </>
  );
}
