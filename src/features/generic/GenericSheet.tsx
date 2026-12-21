import { useId, useState } from 'react';
import { Sheet } from '../../ui/Sheet';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { KINDS } from './kinds';

export function GenericSheet({ kindId, rec }: { kindId: string; rec: any }) {
  const t = useT(); const { editGeneric, showToast } = useUI(); const k = KINDS[kindId]; const uid = useId();
  const cur = rec === 'new' ? null : rec;
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(k.fields.map(f => {
    const v = cur?.[f.key] ?? k.defaults[f.key];
    return [f.key, v == null ? (f.type === 'select' ? f.options![0].v : '') : String(v)];
  })));
  const [err, setErr] = useState(false);
  const set = (key: string, v: string) => { setVals({ ...vals, [key]: v }); setErr(false); };
  async function save() {
    if (k.fields.some(f => f.required && !vals[f.key].trim())) return setErr(true);
    const data: Record<string, unknown> = {};
    for (const f of k.fields) {
      const v = vals[f.key];
      data[f.key] = f.type === 'number' ? (v === '' ? undefined : Number(v)) : f.type === 'text' || f.type === 'textarea' ? v.trim() : f.type === 'select' ? v : (v || undefined);
    }
    try {
      if (cur) await k.repo.update(cur.id, data); else await k.repo.create({ ...k.defaults, ...data });
      editGeneric(null); showToast(t('taskSaved'));
    } catch { showToast(t('storageError')); }
  }
  return (
    <Sheet title={`${cur ? t('edit') : t('add')} · ${t(k.single)}`} onClose={() => editGeneric(null)}>
      {k.fields.map(f => { const id = `${uid}-${f.key}`; return (
        <div key={f.key} className="field"><label htmlFor={id}>{t(f.label)}</label>
          {f.type === 'textarea' ? <textarea id={id} className="input" rows={4} value={vals[f.key]} onChange={e => set(f.key, e.target.value)} />
            : f.type === 'select' ? <select id={id} className="input" value={vals[f.key]} onChange={e => set(f.key, e.target.value)}>{f.options!.map(op => <option key={op.v} value={op.v}>{t(op.l)}</option>)}</select>
            : <input id={id} className="input" type={f.type === 'url' ? 'url' : f.type} inputMode={f.type === 'number' ? 'numeric' : undefined} value={vals[f.key]} autoFocus={f.key === 'title'} onChange={e => set(f.key, e.target.value)} />}
        </div>); })}
      {err && <p className="err" role="alert">{t('needTitle')}</p>}
      <div className="actions"><button className="btn ghost" onClick={() => editGeneric(null)}>{t('cancel')}</button><button className="btn" onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}
