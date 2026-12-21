import { useId, useState } from 'react';
import { Sheet } from './Sheet';
import { useT } from '../i18n/i18n';
import { useUI } from './store';
import { SectionSelect, TagSelect } from '../features/sections/pickers';

export interface Field {
  key: string; label: string; required?: boolean; options?: { v: string; l: string }[]; excludeId?: string;
  type: 'text' | 'textarea' | 'date' | 'time' | 'number' | 'select' | 'section' | 'tags' | 'datetime' | 'file';
}
export function FormSheet({ title, fields, initial, onSave, onClose, children }: {
  title: string; fields: Field[]; initial?: Record<string, any>; onSave: (v: Record<string, any>) => Promise<void>; onClose: () => void; children?: React.ReactNode;
}) {
  const t = useT(); const { showToast } = useUI(); const uid = useId();
  const [v, setV] = useState<Record<string, any>>({ ...initial }); const [err, setErr] = useState('');
  const set = (k: string, x: any) => { setV(p => ({ ...p, [k]: x })); setErr(''); };
  async function save() {
    for (const f of fields) if (f.required && !String(v[f.key] ?? '').trim()) return setErr(t('required'));
    try { await onSave(v); onClose(); showToast(t('taskSaved')); } catch { showToast(t('storageError')); }
  }
  return (
    <Sheet title={title} onClose={onClose}>
      {fields.map((f, i) => {
        const id = `${uid}-${f.key}`;
        return (
          <div className="field" key={f.key}>
            {f.type === 'tags' ? <span>{f.label}</span> : <label htmlFor={id}>{f.label}</label>}
            {f.type === 'textarea' ? <textarea id={id} className="input" style={{ minHeight: 96, padding: 12 }} value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
              : f.type === 'select' ? <select id={id} className="input" value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)}>{f.options!.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
              : f.type === 'section' ? <SectionSelect id={id} value={v[f.key] ?? ''} excludeId={f.excludeId} onChange={x => set(f.key, x)} />
              : f.type === 'tags' ? <TagSelect value={v[f.key] ?? []} onChange={x => set(f.key, x)} />
              : f.type === 'file' ? <input id={id} className="input" style={{ paddingTop: 8 }} type="file" onChange={e => set(f.key, e.target.files?.[0] ?? null)} />
              : <input id={id} className="input" autoFocus={i === 0} type={f.type === 'datetime' ? 'datetime-local' : f.type} inputMode={f.type === 'number' ? 'decimal' : undefined}
                  value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />}
          </div>);
      })}
      {children}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="actions"><button className="btn ghost" onClick={onClose}>{t('cancel')}</button><button className="btn" onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}
