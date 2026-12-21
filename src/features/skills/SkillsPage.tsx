import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { Sparkles, Pencil, Trash2 } from 'lucide-react';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Empty, Gone, Loading, useNewParam } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import { LinkedItems } from '../links/LinkedItems';
import type { Skill } from '../../db/schema';

const clamp = (n: number) => Math.max(0, Math.min(10, Math.round(n)));
function SkillForm({ skill, onClose }: { skill?: Skill; onClose: () => void }) {
  const t = useT();
  return (<FormSheet title={skill ? t('editSkill') : t('newSkill')} onClose={onClose}
    fields={[{ key: 'title', label: t('title'), type: 'text', required: true }, { key: 'level', label: t('level') + ' (0-10)', type: 'number' }, { key: 'target', label: t('targetLevel') + ' (0-10)', type: 'number' }]}
    initial={{ title: skill?.title ?? '', level: String(skill?.level ?? 1), target: String(skill?.targetLevel ?? 5) }}
    onSave={async v => { const d = { title: v.title.trim(), level: clamp(Number(v.level) || 0), targetLevel: clamp(Number(v.target) || 0) };
      if (skill) await repos.skills.update(skill.id, d); else await repos.skills.create({ ...d, trainingSeconds: 0 }); }} />);
}
export function SkillsPage() {
  const t = useT(); const nav = useNavigate(); const [open, setOpen] = useNewParam();
  const list = useLiveQuery(() => repos.skills.list(), []);
  return (<>
    <BackBar title={t('skills')} />
    {list === undefined ? <Loading /> : list.length === 0 ? <Empty icon={<Sparkles size={40} strokeWidth={1.5} />} title={t('noSkills')} hint={t('noSkillsHint')} action={t('newSkill')} onAction={() => setOpen(true)} /> : (
      <><div className="list" style={{ marginTop: 0 }}>{list.map(s => (
        <button key={s.id} className="card" style={{ textAlign: 'start', width: '100%' }} onClick={() => nav('/skills/' + s.id)}>
          <strong>{s.title}</strong><small style={{ display: 'block', color: 'var(--text2)', margin: '2px 0 8px' }}>{s.level}/{s.targetLevel} · {(s.trainingSeconds / 3600).toFixed(1)} {t('hours')}</small>
          <Bar value={s.targetLevel ? Math.min(100, Math.round(100 * s.level / s.targetLevel)) : 0} /></button>))}</div>
        <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{t('newSkill')}</button></>)}
    {open && <SkillForm onClose={() => setOpen(false)} />}
  </>);
}
export function SkillDetail() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate(); const { showToast } = useUI();
  const s = useLiveQuery(() => repos.skills.get(id), [id]); const [h, setH] = useState(''); const [edit, setEdit] = useState(false);
  if (s === undefined) return <><BackBar title={t('skills')} /><Loading /></>;
  if (!s || s.deletedAt) return <Gone title={t('skills')} />;
  return (<>
    <BackBar title={s.title} />
    <div className="stats" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
      <div className="card stat"><b>{s.level}/{s.targetLevel}</b><span>{t('level')}</span>
        <div className="actions" style={{ justifyContent: 'center', marginTop: 8 }}>
          <button className="btn ghost" aria-label={t('levelDown')} onClick={() => attempt(() => repos.skills.update(id, { level: clamp(s.level - 1) }))}>−</button>
          <button className="btn ghost" aria-label={t('levelUp')} onClick={() => attempt(() => repos.skills.update(id, { level: clamp(s.level + 1) }))}>+</button></div></div>
      <div className="card stat"><b>{(s.trainingSeconds / 3600).toFixed(1)}</b><span>{t('trainingHours')}</span></div>
    </div>
    <Bar value={s.targetLevel ? Math.min(100, Math.round(100 * s.level / s.targetLevel)) : 0} />
    <div style={{ display: 'flex', gap: 8, margin: '16px 0' }}>
      <input className="input" type="number" min="0" step="0.25" inputMode="decimal" aria-label={t('addHours')} placeholder={t('addHours')} value={h} onChange={e => setH(e.target.value)} />
      <button className="btn" aria-label={t('addHours')} onClick={() => { const n = Number(h); if (n > 0) attempt(async () => { await repos.skills.update(id, { trainingSeconds: s.trainingSeconds + Math.round(n * 3600) }); setH(''); }); }}>+</button></div>
    <div className="actions" style={{ justifyContent: 'flex-start' }}>
      <button className="btn ghost" onClick={() => setEdit(true)}><Pencil size={16} /> {t('editSkill')}</button>
      <button className="btn ghost danger" onClick={() => attempt(async () => { await repos.skills.remove(id); showToast(t('itemDeleted'), () => attempt(() => repos.skills.restore(id))); nav(-1); })}><Trash2 size={16} /> {t('delete')}</button></div>
    <LinkedItems me={{ type: 'skill', id }} />
    {edit && <SkillForm skill={s} onClose={() => setEdit(false)} />}
  </>);
}
