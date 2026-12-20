import { useState } from 'react';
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
  const t = useT(); const { showToast } = useUI();
  const [v, setV] = useState<Record<string, any>>({ ...initial }); const [err, setErr] = useState('');
  const set = (k: string, x: any) => { setV(p => ({ ...p, [k]: x })); setErr(''); };
  async function save() {
    for (const f of fields) if (f.required && !String(v[f.key] ?? '').trim()) return setErr(t('required'));
    try { await onSave(v); onClose(); showToast(t('taskSaved')); } catch { showToast(t('storageError')); }
  }
  return (
    <Sheet title={title} onClose={onClose}>
      {fields.map((f, i) => (
        <div className="field" key={f.key}>
          <span>{f.label}</span>
          {f.type === 'textarea' ? <textarea className="input" style={{ minHeight: 96, padding: 12 }} value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />
            : f.type === 'select' ? <select className="input" value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)}>{f.options!.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}</select>
            : f.type === 'section' ? <SectionSelect value={v[f.key] ?? ''} excludeId={f.excludeId} onChange={x => set(f.key, x)} />
            : f.type === 'tags' ? <TagSelect value={v[f.key] ?? []} onChange={x => set(f.key, x)} />
            : f.type === 'file' ? <input className="input" style={{ paddingTop: 8 }} type="file" onChange={e => set(f.key, e.target.files?.[0] ?? null)} />
            : <input className="input" autoFocus={i === 0} type={f.type === 'datetime' ? 'datetime-local' : f.type} inputMode={f.type === 'number' ? 'decimal' : undefined}
                value={v[f.key] ?? ''} onChange={e => set(f.key, e.target.value)} />}
        </div>))}
      {children}
      {err && <p className="err">{err}</p>}
      <div className="actions"><button className="btn ghost" onClick={onClose}>{t('cancel')}</button><button className="btn" onClick={save}>{t('save')}</button></div>
    </Sheet>
  );
}
