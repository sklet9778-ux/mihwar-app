import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt } from '../../ui/store';
import type { Section } from '../../db/schema';

export function flattenSections(secs: Section[], excludeId?: string) {
  const walk = (parent: string | null, depth: number): { s: Section; depth: number }[] =>
    secs.filter(s => (s.parentId ?? null) === parent && s.id !== excludeId).sort((a, b) => a.order - b.order)
      .flatMap(s => [{ s, depth }, ...walk(s.id, depth + 1)]);
  return walk(null, 0);
}
export function SectionSelect({ value, onChange, excludeId, label, id }: { value: string; onChange: (v: string) => void; excludeId?: string; label?: string; id?: string }) {
  const t = useT(); const secs = useLiveQuery(() => repos.sections.list(), []) ?? [];
  return (
    <select id={id} className="input" value={value} aria-label={label} onChange={e => onChange(e.target.value)}>
      <option value="">{t('noSection')}</option>
      {flattenSections(secs, excludeId).map(({ s, depth }) => <option key={s.id} value={s.id}>{'— '.repeat(depth) + s.name}</option>)}
    </select>
  );
}
export function TagSelect({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const t = useT(); const tags = useLiveQuery(() => repos.tags.list(), []) ?? []; const [n, setN] = useState('');
  const flip = (id: string) => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  const add = () => { const name = n.trim(); if (!name) return; attempt(async () => { const ex = tags.find(x => x.name === name); const tag = ex ?? await repos.tags.create({ name }); if (!value.includes(tag.id)) onChange([...value, tag.id]); setN(''); }); };
  return (
    <div>
      <div className="tabs" style={{ flexWrap: 'wrap' }}>{tags.map(g => <button key={g.id} type="button" className={'chip' + (value.includes(g.id) ? ' on' : '')} onClick={() => flip(g.id)}>{g.name}</button>)}</div>
      <div style={{ display: 'flex', gap: 8 }}><input className="input" aria-label={t('newTag')} placeholder={t('newTag')} value={n} onChange={e => setN(e.target.value)} />
        <button type="button" className="btn ghost" onClick={add}>{t('addTag')}</button></div>
    </div>
  );
}
