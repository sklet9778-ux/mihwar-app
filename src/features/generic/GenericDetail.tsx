import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { Archive, Pencil, Trash2 } from 'lucide-react';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Gone, Loading } from '../../ui/Bits';
import { LinkedItems } from '../links/LinkedItems';
import { Milestones } from '../goals/Milestones';
import { useOwnerProgress } from '../goals/progress';
import { KINDS, optLabel } from './kinds';

function Progress({ type, id }: { type: string; id: string }) {
  const t = useT(); const p = useOwnerProgress(type, id);
  return (<div style={{ margin: '12px 0' }}><p className="sub" style={{ margin: '0 0 4px' }}>{t('progressL')}: {p}%</p><Bar value={p} /></div>);
}
function Training({ id, seconds }: { id: string; seconds: number }) {
  const t = useT(); const [m, setM] = useState(''); const k = KINDS.skills;
  const add = () => { const n = Number(m); if (n > 0) attempt(async () => { await k.repo.update(id, { trainingSeconds: seconds + n * 60 }); setM(''); }); };
  return (
    <section style={{ marginTop: 16 }}>
      <p className="sub" style={{ margin: '0 0 4px' }}>{t('trained')}: {(seconds / 3600).toFixed(1)} {t('hrs')}</p>
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" type="number" min="1" inputMode="numeric" aria-label={t('addMinutes')} placeholder={t('addMinutes')} value={m} onChange={e => setM(e.target.value)} />
        <button className="btn" aria-label={t('addMinutes')} onClick={add}>+</button></div>
    </section>
  );
}

export function GenericDetail({ kind }: { kind: string }) {
  const k = KINDS[kind]; const { id = '' } = useParams(); const t = useT(); const nav = useNavigate();
  const { editGeneric, showToast } = useUI();
  const r = useLiveQuery(() => k.repo.get(id), [id]) as any;
  if (r === undefined) return <><BackBar title={t(k.title)} /><Loading /></>;
  if (!r || r.deletedAt) return <Gone title={t(k.title)} />;
  const del = () => attempt(async () => { await k.repo.remove(id); showToast(t('itemDeleted'), () => attempt(() => k.repo.restore(id))); nav(-1); });
  const arch = () => attempt(async () => { await k.repo.archive(id); showToast(t('archived'), () => attempt(() => k.repo.unarchive(id))); nav(-1); });
  return (
    <>
      <BackBar title={r.title} />
      {k.progress && <Progress type={k.refType} id={id} />}
      <div className="card">
        {k.fields.filter(f => f.key !== 'title' && r[f.key] != null && r[f.key] !== '').map(f => (
          f.type === 'textarea'
            ? <div key={f.key} style={{ padding: '8px 0', whiteSpace: 'pre-wrap' }}>{r[f.key]}</div>
            : <div key={f.key} className="kv"><span style={{ color: 'var(--text2)' }}>{t(f.label)}</span>
              <span>{f.type === 'select' ? optLabel(k, f.key, r[f.key], t) : f.type === 'url' ? <a href={r[f.key]} target="_blank" rel="noreferrer">{r[f.key]}</a> : String(r[f.key])}</span></div>
        ))}
      </div>
      {k.training && <Training id={id} seconds={r.trainingSeconds ?? 0} />}
      <div className="actions" style={{ margin: '16px 0', justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className="btn ghost" onClick={() => editGeneric({ kind, rec: r })}><Pencil size={16} /> {t('edit')}</button>
        <button className="btn ghost" onClick={arch}><Archive size={16} /> {t('archive')}</button>
        <button className="btn ghost danger" onClick={del}><Trash2 size={16} /> {t('delete')}</button>
      </div>
      {k.milestones && <Milestones ownerId={id} />}
      <LinkedItems me={{ type: k.refType, id }} />
    </>
  );
}
