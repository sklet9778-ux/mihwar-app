import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link2, X } from 'lucide-react';
import { addLink, linkedRefs, type Ref } from '../../db/links';
import { listOfType, resolveRef, unlink, REF_TYPES, type RefType, type Resolved } from '../../db/entities';
import { Sheet } from '../../ui/Sheet';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';

export function LinkedItems({ me }: { me: Ref }) {
  const t = useT(); const nav = useNavigate(); const { showToast } = useUI();
  const [pick, setPick] = useState(false);
  const items = useLiveQuery(async () => {
    const refs = await linkedRefs(me);
    return (await Promise.all(refs.map(resolveRef))).filter(Boolean) as Resolved[];
  }, [me.type, me.id]) ?? [];
  return (
    <section style={{ marginTop: 24 }}>
      <h3 style={{ margin: '0 0 8px' }}>{t('linked')}</h3>
      {items.length === 0 && <p className="sub">{t('nothingLinked')}</p>}
      <div className="list" style={{ marginTop: 0 }}>
        {items.map(x => (
          <div key={x.type + x.id} className="card row">
            <button className="t" onClick={() => nav(x.path)}><strong>{x.title}</strong><small>{t(TYPE_KEY[x.type as RefType])}</small></button>
            <button className="check" aria-label="unlink" onClick={async () => { await unlink(me, x); showToast(t('unlinked')); }}><X size={18} /></button>
          </div>
        ))}
      </div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setPick(true)}><Link2 size={16} /> {t('linkItem')}</button>
      {pick && <Picker me={me} onClose={() => setPick(false)} />}
    </section>
  );
}

function Picker({ me, onClose }: { me: Ref; onClose: () => void }) {
  const t = useT(); const { showToast } = useUI();
  const [type, setType] = useState<RefType>('task');
  const list = useLiveQuery(() => listOfType(type), [type]) ?? [];
  return (
    <Sheet title={t('linkItem')} onClose={onClose}>
      <div className="tabs">{REF_TYPES.map(k => (
        <button key={k} className={'chip' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{t(k)}</button>))}</div>
      <div className="list">
        {list.filter(x => !(type === me.type && x.id === me.id)).map(x => (
          <button key={x.id} className="opt" onClick={async () => { await addLink(me, { type, id: x.id }); showToast(t('linkedNow')); onClose(); }}>{x.title}</button>
        ))}
      </div>
    </Sheet>
  );
}
