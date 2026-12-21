import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Circle, CheckCircle2, X } from 'lucide-react';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { getMilestones } from './progress';
import { attempt } from '../../ui/store';

export function Milestones({ ownerId }: { ownerId: string }) {
  const t = useT(); const [m, setM] = useState('');
  const ms = useLiveQuery(() => getMilestones(ownerId), [ownerId]) ?? [];
  const add = () => { if (m.trim()) attempt(async () => { await repos.milestones.create({ goalId: ownerId, title: m.trim(), done: false, order: Date.now() }); setM(''); }); };
  return (
    <section style={{ marginTop: 24 }}>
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
        <input className="input" aria-label={t('addMilestone')} placeholder={t('addMilestone')} value={m} onChange={e => setM(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <button className="btn" aria-label={t('addMilestone')} onClick={add}>+</button></div>
    </section>
  );
}
