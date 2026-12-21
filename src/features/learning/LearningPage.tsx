import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { BackBar, Bar, Empty, Loading, useNewParam } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';

export function LearningPage() {
  const t = useT(); const nav = useNavigate(); const [open, setOpen] = useNewParam();
  const rows = useLiveQuery(async () => {
    const out = [];
    for (const p of await repos.paths.list()) {
      const cs = await db.table('courses').where('pathId').equals(p.id).filter(c => !c.deletedAt).primaryKeys();
      const ls = cs.length ? await db.table('lessons').where('courseId').anyOf(cs as string[]).filter(l => !l.deletedAt).toArray() : [];
      out.push({ p, total: ls.length, done: ls.filter(l => l.done).length });
    }
    return out;
  }, []);
  return (
    <>
      <BackBar title={t('learning')} />
      {rows === undefined ? <Loading /> : rows.length === 0 ? <Empty icon={<GraduationCap size={40} strokeWidth={1.5} />} title={t('noPaths')} hint={t('noPathsHint')} action={t('newPath')} onAction={() => setOpen(true)} /> : (
        <><div className="list" style={{ marginTop: 0 }}>{rows.map(({ p, total, done }) => (
          <button key={p.id} className="card" style={{ textAlign: 'start', width: '100%' }} onClick={() => nav('/learning/' + p.id)}>
            <strong>{p.title}</strong><small style={{ display: 'block', color: 'var(--text2)', margin: '2px 0 8px' }}>{done}/{total} {t('lessonsOf')}</small>
            <Bar value={total ? Math.round(100 * done / total) : 0} /></button>))}</div>
          <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{t('newPath')}</button></>)}
      {open && <FormSheet title={t('newPath')} onClose={() => setOpen(false)}
        fields={[{ key: 'title', label: t('title'), type: 'text', required: true }, { key: 'description', label: t('description'), type: 'textarea' }, { key: 'sectionId', label: t('section'), type: 'section' }]}
        onSave={async v => { await repos.paths.create({ title: v.title.trim(), description: v.description || undefined, sectionId: v.sectionId || null }); }} />}
    </>
  );
}
