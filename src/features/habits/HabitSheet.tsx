import { useState } from 'react';
import { Sheet } from '../../ui/Sheet';
import { useT, type Key } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { repos } from '../../db/repo';
import type { Habit } from '../../db/schema';
import { SectionSelect } from '../sections/pickers';

export function HabitSheet({ habit }: { habit: Habit | 'new' }) {
  const t = useT(); const { editHabit, showToast } = useUI();
  const cur = habit === 'new' ? null : habit;
  const [title, setTitle] = useState(cur?.title ?? '');
  const [days, setDays] = useState<number[]>(cur?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [time, setTime] = useState(cur?.time ?? '');
  const [dur, setDur] = useState(cur?.durationMin ? String(cur.durationMin) : '');
  const [err, setErr] = useState('');
  const [sec, setSec] = useState(cur?.sectionId ?? '');
  const flip = (d: number) => setDays(days.includes(d) ? days.filter(x => x !== d) : [...days, d].sort());
  async function save() {
    if (!title.trim()) return setErr(t('needTitle'));
    if (!days.length) return setErr(t('needDays'));
    const data = { title: title.trim(), days, time: time || undefined, durationMin: dur ? Number(dur) : undefined, sectionId: sec || null };
    try {
      if (cur) await repos.habits.update(cur.id, data); else await repos.habits.create({ ...data, tagIds: [] });
      editHabit(null); showToast(t('taskSaved'));
    } catch { showToast(t('storageError')); }
  }
  return (
    <Sheet title={cur ? t('editHabit') : t('newHabit')} onClose={() => editHabit(null)}>
      <label className="field"><span>{t('title')}</span><input className="input" value={title} autoFocus onChange={e => { setTitle(e.target.value); setErr(''); }} /></label>
      <div className="field"><span>{t('repeatDays')}</span>
        <div className="tabs" style={{ flexWrap: 'wrap' }}>{[0, 1, 2, 3, 4, 5, 6].map(d => (
          <button key={d} className={'chip' + (days.includes(d) ? ' on' : '')} onClick={() => { flip(d); setErr(''); }}>{t(('d' + d) as Key)}</button>))}</div></div>
      <label className="field"><span>{t('time')}</span><input className="input" type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
      <label className="field"><span>{t('duration')}</span><input className="input" type="number" min="1" inputMode="numeric" value={dur} onChange={e => setDur(e.target.value)} /></label>
      <div className="field"><span>{t('section')}</span><SectionSelect value={sec} onChange={setSec} label={t('section')} /></div>
      {err && <p className="err">{err}</p>}
      <div className="actions"><button className="btn ghost" onClick={() => editHabit(null)}>{t('cancel')}</button><button className="btn" onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}
