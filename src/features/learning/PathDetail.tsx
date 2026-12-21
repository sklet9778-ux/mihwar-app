import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { Circle, CheckCircle2, Pencil, Trash2, X } from 'lucide-react';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Gone, Loading } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import { LinkedItems } from '../links/LinkedItems';
import type { Course, Lesson } from '../../db/schema';

function CourseBlock({ c }: { c: Course }) {
  const t = useT(); const [title, setTitle] = useState(''); const [edit, setEdit] = useState<Lesson | null>(null);
  const ls = useLiveQuery(() => db.table<Lesson>('lessons').where('courseId').equals(c.id).filter(l => !l.deletedAt).sortBy('order'), [c.id]) ?? [];
  const add = () => { if (title.trim()) attempt(async () => { await repos.lessons.create({ courseId: c.id, title: title.trim(), done: false, order: Date.now() }); setTitle(''); }); };
  return (
    <div className="card" style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center' }}><strong style={{ flex: 1 }}>{c.title}</strong>
        <button className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.courses.remove(c.id))}><Trash2 size={18} /></button></div>
      {ls.map(l => (
        <div key={l.id} className={'row' + (l.done ? ' done' : '')} style={{ padding: 0 }}>
          <button className="check" aria-label={t('toggleDone')} onClick={() => attempt(() => repos.lessons.update(l.id, { done: !l.done }))}>{l.done ? <CheckCircle2 /> : <Circle />}</button>
          <div className="t"><strong>{l.title}</strong>{l.reviewAt && <small>{t('reviewDate')}: {l.reviewAt}</small>}</div>
          <button className="check" aria-label={t('editLesson')} onClick={() => setEdit(l)}><Pencil size={16} /></button>
          <button className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.lessons.remove(l.id))}><X size={16} /></button>
        </div>))}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <input className="input" aria-label={t('newLesson')} placeholder={t('newLesson')} value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <button className="btn" aria-label={t('newLesson')} onClick={add}>+</button></div>
      {edit && <FormSheet title={t('editLesson')} onClose={() => setEdit(null)}
        fields={[{ key: 'title', label: t('title'), type: 'text', required: true }, { key: 'notes', label: t('notes'), type: 'textarea' }, { key: 'reviewAt', label: t('reviewDate'), type: 'date' }]}
        initial={{ title: edit.title, notes: edit.notes ?? '', reviewAt: edit.reviewAt ?? '' }}
        onSave={async v => { await repos.lessons.update(edit.id, { title: v.title.trim(), notes: v.notes || undefined, reviewAt: v.reviewAt || undefined }); }} />}
    </div>
  );
}
export function PathDetail() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate(); const { showToast } = useUI();
  const p = useLiveQuery(() => repos.paths.get(id), [id]); const [c, setC] = useState(''); const [editP, setEditP] = useState(false);
  const cs = useLiveQuery(() => db.table<Course>('courses').where('pathId').equals(id).filter(x => !x.deletedAt).sortBy('order'), [id]) ?? [];
  const prog = useLiveQuery(async () => { const ids = cs.map(x => x.id); const ls = ids.length ? await db.table<Lesson>('lessons').where('courseId').anyOf(ids).filter(l => !l.deletedAt).toArray() : []; return ls.length ? Math.round(100 * ls.filter(l => l.done).length / ls.length) : 0; }, [cs.map(x => x.id).join()]) ?? 0;
  if (p === undefined) return <><BackBar title={t('learning')} /><Loading /></>;
  if (!p || p.deletedAt) return <Gone title={t('learning')} />;
  const addC = () => { if (c.trim()) attempt(async () => { await repos.courses.create({ pathId: id, title: c.trim(), order: Date.now() }); setC(''); }); };
  return (
    <>
      <BackBar title={p.title} />
      {p.description && <p className="sub">{p.description}</p>}<Bar value={prog} />
      <div className="actions" style={{ margin: '16px 0', justifyContent: 'flex-start' }}>
        <button className="btn ghost" onClick={() => setEditP(true)}><Pencil size={16} /> {t('editPath')}</button>
        <button className="btn ghost danger" onClick={() => attempt(async () => { await repos.paths.remove(id); showToast(t('itemDeleted'), () => attempt(() => repos.paths.restore(id))); nav(-1); })}><Trash2 size={16} /> {t('delete')}</button></div>
      <h3 style={{ margin: 0 }}>{t('courses')}</h3>
      {cs.map(x => <CourseBlock key={x.id} c={x} />)}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <input className="input" aria-label={t('newCourse')} placeholder={t('newCourse')} value={c} onChange={e => setC(e.target.value)} onKeyDown={e => e.key === 'Enter' && addC()} /><button className="btn" aria-label={t('newCourse')} onClick={addC}>+</button></div>
      <LinkedItems me={{ type: 'path', id }} />
      {editP && <FormSheet title={t('editPath')} onClose={() => setEditP(false)}
        fields={[{ key: 'title', label: t('title'), type: 'text', required: true }, { key: 'description', label: t('description'), type: 'textarea' }, { key: 'sectionId', label: t('section'), type: 'section' }]}
        initial={{ title: p.title, description: p.description ?? '', sectionId: p.sectionId ?? '' }}
        onSave={async v => { await repos.paths.update(id, { title: v.title.trim(), description: v.description || undefined, sectionId: v.sectionId || null }); }} />}
    </>
  );
}
