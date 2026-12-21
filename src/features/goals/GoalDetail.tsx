import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Circle, CheckCircle2, Pencil, Trash2, X, Archive } from 'lucide-react';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Gone, Loading } from '../../ui/Bits';
import { LinkedItems } from '../links/LinkedItems';
import { getMilestones, useGoalProgress } from './progress';
import type { Achievement } from '../../db/schema';

export function GoalDetail() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate(); const { editGoal, showToast } = useUI();
  const g = useLiveQuery(() => repos.goals.get(id), [id]);
  const ms = useLiveQuery(() => getMilestones(id), [id]) ?? [];
  const ach = useLiveQuery(() => db.table<Achievement>('achievements').where('goalId').equals(id).filter(a => !a.deletedAt).reverse().sortBy('createdAt'), [id]) ?? [];
  const [m, setM] = useState(''); const [a, setA] = useState('');
  const p = useGoalProgress(g ?? ({ id, manualProgress: undefined } as any));
  if (g === undefined) return <><BackBar title={t('goals')} /><Loading /></>;
  if (!g || g.deletedAt) return <Gone title={t('goals')} />;
  const addM = () => { if (m.trim()) attempt(async () => { await repos.milestones.create({ goalId: id, title: m.trim(), done: false, order: Date.now() }); setM(''); }); };
  const addA = () => { if (a.trim()) attempt(async () => { await repos.achievements.create({ goalId: id, text: a.trim(), date: format(new Date(), 'yyyy-MM-dd') }); setA(''); }); };
  const del = () => attempt(async () => { await repos.goals.remove(id); showToast(t('itemDeleted'), () => attempt(() => repos.goals.restore(id))); nav(-1); });
  return (
    <>
      <BackBar title={g.title} />
      <p className="sub">{t(g.period)}{g.dueDate ? ' · ' + g.dueDate : ''} · {p}%</p>
      <Bar value={p} />
      <div className="actions" style={{ margin: '16px 0', justifyContent: 'flex-start' }}>
        <button className="btn ghost" onClick={() => editGoal(g)}><Pencil size={16} /> {t('editGoal')}</button>
        <button className="btn ghost" onClick={() => attempt(async () => { await repos.goals.archive(id); showToast(t('archived'), () => attempt(() => repos.goals.unarchive(id))); nav(-1); })}><Archive size={16} /> {t('archive')}</button>
        <button className="btn ghost danger" onClick={del}><Trash2 size={16} /> {t('delete')}</button>
      </div>
      <h3 style={{ margin: '0 0 8px' }}>{t('milestones')}</h3>
      <div className="list" style={{ marginTop: 0 }}>
        {ms.map(x => (
          <div key={x.id} className={'card row' + (x.done ? ' done' : '')}>
            <button className="check" aria-label={t('toggleDone')} onClick={() => attempt(() => repos.milestones.update(x.id, { done: !x.done }))}>{x.done ? <CheckCircle2 /> : <Circle />}</button>
            <div className="t"><strong>{x.title}</strong></div>
            <button className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.milestones.remove(x.id))}><X size={18} /></button>
          </div>))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input className="input" aria-label={t('addMilestone')} placeholder={t('addMilestone')} value={m} onChange={e => setM(e.target.value)} onKeyDown={e => e.key === 'Enter' && addM()} />
        <button className="btn" aria-label={t('addMilestone')} onClick={addM}>+</button></div>
      <h3 style={{ margin: '24px 0 8px' }}>{t('achievements')}</h3>
      <div className="list" style={{ marginTop: 0 }}>
        {ach.map(x => (<div key={x.id} className="card row"><div className="t"><strong>{x.text}</strong><small>{x.date}</small></div>
          <button className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.achievements.remove(x.id))}><X size={18} /></button></div>))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input className="input" aria-label={t('addAchievement')} placeholder={t('addAchievement')} value={a} onChange={e => setA(e.target.value)} onKeyDown={e => e.key === 'Enter' && addA()} />
        <button className="btn" aria-label={t('addAchievement')} onClick={addA}>+</button></div>
      <LinkedItems me={{ type: 'goal', id }} />
    </>
  );
}
