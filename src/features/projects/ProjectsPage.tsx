import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { Briefcase, Circle, CheckCircle2, Pencil, Trash2, X, Archive } from 'lucide-react';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Bar, Empty, Gone, Loading, useNewParam } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import { LinkedItems } from '../links/LinkedItems';
import { getMilestones, useProgress } from '../goals/progress';
import type { Project } from '../../db/schema';

type St = Project['status'];
function ProjectForm({ project, onClose }: { project?: Project; onClose: () => void }) {
  const t = useT();
  return (<FormSheet title={project ? t('editProject') : t('newProject')} onClose={onClose}
    fields={[{ key: 'title', label: t('title'), type: 'text', required: true }, { key: 'description', label: t('description'), type: 'textarea' },
      { key: 'status', label: t('status'), type: 'select', options: [{ v: 'active', l: t('active') }, { v: 'paused', l: t('paused') }, { v: 'done', l: t('projectDone') }] },
      { key: 'startDate', label: t('startDate'), type: 'date' }, { key: 'endDate', label: t('endDate'), type: 'date' }, { key: 'sectionId', label: t('section'), type: 'section' }]}
    initial={{ title: project?.title ?? '', description: project?.description ?? '', status: project?.status ?? 'active', startDate: project?.startDate ?? '', endDate: project?.endDate ?? '', sectionId: project?.sectionId ?? '' }}
    onSave={async v => { const d = { title: v.title.trim(), description: v.description || undefined, status: v.status, startDate: v.startDate || undefined, endDate: v.endDate || undefined, sectionId: v.sectionId || null };
      if (project) await repos.projects.update(project.id, d); else await repos.projects.create(d); }} />);
}
function Card({ p }: { p: Project }) {
  const nav = useNavigate(); const pr = useProgress('project', p.id);
  return (<button className="card" style={{ textAlign: 'start', width: '100%' }} onClick={() => nav('/projects/' + p.id)}>
    <strong>{p.title}</strong><small style={{ display: 'block', color: 'var(--text2)', margin: '2px 0 8px' }}>{pr}%{p.endDate ? ' · ' + p.endDate : ''}</small><Bar value={pr} /></button>);
}
export function ProjectsPage() {
  const t = useT(); const [open, setOpen] = useNewParam(); const [tab, setTab] = useState<St>('active');
  const all = useLiveQuery(() => repos.projects.list(), []);
  const list = (all ?? []).filter(p => p.status === tab);
  return (<>
    <BackBar title={t('projects')} />
    {all === undefined ? <Loading /> : all.length === 0 ? <Empty icon={<Briefcase size={40} strokeWidth={1.5} />} title={t('noProjects')} hint={t('noProjectsHint')} action={t('newProject')} onAction={() => setOpen(true)} /> : (<>
      <div className="tabs">{(['active', 'paused', 'done'] as St[]).map(k => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k === 'done' ? 'projectDone' : k)}</button>)}</div>
      <div className="list" style={{ marginTop: 0 }}>{list.map(p => <Card key={p.id} p={p} />)}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{t('newProject')}</button></>)}
    {open && <ProjectForm onClose={() => setOpen(false)} />}
  </>);
}
export function ProjectDetail() {
  const { id = '' } = useParams(); const t = useT(); const nav = useNavigate(); const { showToast } = useUI();
  const p = useLiveQuery(() => repos.projects.get(id), [id]); const ms = useLiveQuery(() => getMilestones(id), [id]) ?? [];
  const pr = useProgress('project', id); const [m, setM] = useState(''); const [edit, setEdit] = useState(false);
  if (p === undefined) return <><BackBar title={t('projects')} /><Loading /></>;
  if (!p || p.deletedAt) return <Gone title={t('projects')} />;
  const add = () => { if (m.trim()) attempt(async () => { await repos.milestones.create({ goalId: id, title: m.trim(), done: false, order: Date.now() }); setM(''); }); };
  return (<>
    <BackBar title={p.title} />
    <p className="sub">{t(p.status === 'done' ? 'projectDone' : p.status)}{p.startDate ? ' · ' + p.startDate : ''}{p.endDate ? ' → ' + p.endDate : ''} · {pr}%</p>
    {p.description && <p>{p.description}</p>}<Bar value={pr} />
    <div className="tabs" style={{ marginTop: 12 }}>{(['active', 'paused', 'done'] as St[]).map(k => <button key={k} className={'chip' + (p.status === k ? ' on' : '')} onClick={() => attempt(() => repos.projects.update(id, { status: k }))}>{t(k === 'done' ? 'projectDone' : k)}</button>)}</div>
    <div className="actions" style={{ margin: '8px 0 16px', justifyContent: 'flex-start', flexWrap: 'wrap' }}>
      <button className="btn ghost" onClick={() => setEdit(true)}><Pencil size={16} /> {t('editProject')}</button>
      <button className="btn ghost" onClick={() => attempt(async () => { await repos.projects.archive(id); showToast(t('archived'), () => attempt(() => repos.projects.unarchive(id))); nav(-1); })}><Archive size={16} /> {t('archive')}</button>
      <button className="btn ghost danger" onClick={() => attempt(async () => { await repos.projects.remove(id); showToast(t('itemDeleted'), () => attempt(() => repos.projects.restore(id))); nav(-1); })}><Trash2 size={16} /> {t('delete')}</button></div>
    <h3 style={{ margin: '0 0 8px' }}>{t('phases')}</h3>
    <div className="list" style={{ marginTop: 0 }}>{ms.map(x => (<div key={x.id} className={'card row' + (x.done ? ' done' : '')}>
      <button className="check" aria-label={t('toggleDone')} onClick={() => attempt(() => repos.milestones.update(x.id, { done: !x.done }))}>{x.done ? <CheckCircle2 /> : <Circle />}</button>
      <div className="t"><strong>{x.title}</strong></div><button className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.milestones.remove(x.id))}><X size={18} /></button></div>))}</div>
    <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><input className="input" aria-label={t('addMilestone')} placeholder={t('addMilestone')} value={m} onChange={e => setM(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} /><button className="btn" aria-label={t('addMilestone')} onClick={add}>+</button></div>
    <LinkedItems me={{ type: 'project', id }} />
    {edit && <ProjectForm project={p} onClose={() => setEdit(false)} />}
  </>);
}
