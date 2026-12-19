import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { BackBar } from '../../ui/Bits';
import { KINDS, defaultSub } from './kinds';

export function GenericPage({ kind }: { kind: string }) {
  const k = KINDS[kind]; const t = useT(); const nav = useNavigate(); const { editGeneric } = useUI();
  const items = (useLiveQuery(() => k.repo.list(), [kind]) ?? []) as any[];
  const [f, setF] = useState(''); const [q, setQ] = useState('');
  const flt = k.fields.find(x => x.key === k.filter);
  const shown = items.filter(r => !f || r[k.filter!] === f)
    .filter(r => !q.trim() || k.search.some(s => String(r[s] ?? '').toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const Ic = k.icon;
  return (
    <>
      {kind === 'library' ? <h1>{t(k.title)}</h1> : <BackBar title={t(k.title)} />}
      <div style={{ display: 'flex', gap: 8 }}>
        <input className="input" placeholder={t('searchAll')} value={q} onChange={e => setQ(e.target.value)} />
        <button className="btn" onClick={() => editGeneric({ kind, rec: 'new' })} aria-label={t('add')}><Plus size={20} /></button>
      </div>
      {flt && <div className="tabs" style={{ marginTop: 12 }}>
        <button className={'chip' + (!f ? ' on' : '')} onClick={() => setF('')}>{t('all')}</button>
        {flt.options!.map(o => <button key={o.v} className={'chip' + (f === o.v ? ' on' : '')} onClick={() => setF(o.v)}>{t(o.l)}</button>)}</div>}
      {shown.length === 0 ? (
        <div className="empty"><Ic size={40} strokeWidth={1.5} /><h3>{t('emptyList')}</h3><p>{t('emptyListHint')}</p>
          <button className="btn" onClick={() => editGeneric({ kind, rec: 'new' })}>{t('add')}</button></div>
      ) : (
        <div className="list">{shown.map(r => (
          <button key={r.id} className="card" style={{ textAlign: 'start', width: '100%' }} onClick={() => nav(`${k.base}/${r.id}`)}>
            <strong>{r.title}</strong>
            <small style={{ display: 'block', color: 'var(--text2)' }}>{defaultSub(k, r, t)}</small>
          </button>))}</div>
      )}
    </>
  );
}
