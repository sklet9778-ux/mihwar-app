import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowUp, ArrowDown, Eye, EyeOff, Archive, Pencil, Trash2, Plus, Folder } from 'lucide-react';
import { repos } from '../../db/repo';
import { pathOf } from '../../db/entities';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Empty, Gone, Loading } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import { flattenSections } from './pickers';
import type { Section } from '../../db/schema';

export function SectionsPage() {
  const t = useT(); const { showToast } = useUI(); const secsQ = useLiveQuery(() => repos.sections.list(), []); const secs = secsQ ?? [];
  const [form, setForm] = useState<{ s?: Section; parent?: string } | null>(null);
  const move = async (s: Section, dir: -1 | 1) => {
    const sib = secs.filter(x => (x.parentId ?? null) === (s.parentId ?? null)).sort((a, b) => a.order - b.order); const i = sib.findIndex(x => x.id === s.id); const o = sib[i + dir]; if (!o) return;
    await repos.sections.update(s.id, { order: o.order }); await repos.sections.update(o.id, { order: s.order });
  };
  const rows = flattenSections(secs);
  return (<>
    <BackBar title={t('manageSections')} />
    {secsQ === undefined ? <Loading /> : rows.length === 0 ? <Empty icon={<Folder size={40} strokeWidth={1.5} />} title={t('noSections')} hint={t('noSectionsHint')} action={t('newSection')} onAction={() => setForm({})} /> : (<>
      <div className="list" style={{ marginTop: 0 }}>{rows.map(({ s, depth }) => (
        <div key={s.id} className="card row" style={{ marginInlineStart: depth * 16, flexWrap: 'wrap' }}>
          <div className="t"><strong>{s.name}</strong>{s.hidden && <small>{t('hiddenLabel')}</small>}</div>
          <button className="check" aria-label={t('moveUp')} onClick={() => attempt(() => move(s, -1))}><ArrowUp size={16} /></button>
          <button className="check" aria-label={t('moveDown')} onClick={() => attempt(() => move(s, 1))}><ArrowDown size={16} /></button>
          <button className="check" aria-label={t('addSub')} onClick={() => setForm({ parent: s.id })}><Plus size={16} /></button>
          <button className="check" aria-label={s.hidden ? t('show') : t('hide')} onClick={() => attempt(() => repos.sections.update(s.id, { hidden: !s.hidden }))}>{s.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          <button className="check" aria-label={t('editSection')} onClick={() => setForm({ s })}><Pencil size={16} /></button>
          <button className="check" aria-label={t('archive')} onClick={() => attempt(async () => { await repos.sections.archive(s.id); showToast(t('archived'), () => attempt(() => repos.sections.unarchive(s.id))); })}><Archive size={16} /></button>
          <button className="check" aria-label={t('delete')} onClick={() => attempt(async () => { await repos.sections.remove(s.id); showToast(t('itemDeleted'), () => attempt(() => repos.sections.restore(s.id))); })}><Trash2 size={16} /></button></div>))}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setForm({})}>{t('newSection')}</button></>)}
    {form && <FormSheet title={form.s ? t('editSection') : t('newSection')} onClose={() => setForm(null)}
      fields={[{ key: 'name', label: t('sectionName'), type: 'text', required: true }, { key: 'description', label: t('description'), type: 'textarea' }, { key: 'parentId', label: t('parentSection'), type: 'section', excludeId: form.s?.id }]}
      initial={{ name: form.s?.name ?? '', description: form.s?.description ?? '', parentId: form.s?.parentId ?? form.parent ?? '' }}
      onSave={async v => { const d = { name: v.name.trim(), description: v.description || undefined, parentId: v.parentId || null };
        if (form.s) await repos.sections.update(form.s.id, d); else await repos.sections.create({ ...d, order: Date.now() }); }} />}
  </>);
}
export function SectionView() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate();
  const sec = useLiveQuery(() => repos.sections.get(id), [id]); const subs = (useLiveQuery(() => repos.sections.list(), []) ?? []).filter(s => s.parentId === id && !s.hidden);
  const items = useLiveQuery(async () => {
    const src: [string, any][] = [['task', repos.tasks], ['goal', repos.goals], ['habit', repos.habits], ['project', repos.projects], ['note', repos.notes], ['path', repos.paths]]; const out: { type: string; id: string; title: string }[] = [];
    for (const [type, repo] of src) for (const x of await repo.list()) if (x.sectionId === id) out.push({ type, id: x.id, title: x.title });
    return out; }, [id]);
  if (sec === undefined || items === undefined) return <><BackBar title={t('sections')} /><Loading /></>;
  if (!sec || sec.deletedAt) return <Gone title={t('sections')} />;
  return (<>
    <BackBar title={sec.name} />{sec.description && <p className="sub">{sec.description}</p>}
    <div className="list" style={{ marginTop: 0 }}>
      {subs.map(s => <button key={s.id} className="card row sec" onClick={() => nav('/s/' + s.id)}><Folder size={18} /><span className="t"><strong>{s.name}</strong></span></button>)}
      {items.map(x => <button key={x.type + x.id} className="card row" onClick={() => nav(pathOf(x.type, x.id))}><span className="t"><strong>{x.title}</strong><small>{t(x.type as any)}</small></span></button>)}
    </div>
    {!subs.length && !items.length && <p className="sub">{t('emptySection')}</p>}
  </>);
}
