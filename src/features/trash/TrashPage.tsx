import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { BackBar } from '../../ui/Bits';

const R: Record<string, any> = { tasks: repos.tasks, goals: repos.goals, habits: repos.habits, projects: repos.projects, skills: repos.skills, notes: repos.notes, library: repos.library, paths: repos.paths, sections: repos.sections };
export function TrashPage() {
  const t = useT(); const [tab, setTab] = useState<'trash' | 'archiveTitle'>('trash');
  const items = useLiveQuery(async () => {
    const out: { key: string; id: string; title: string }[] = [];
    for (const [key, repo] of Object.entries(R)) for (const x of await repo.list(tab === 'trash' ? { deleted: true } : { archived: true })) out.push({ key, id: x.id, title: x.title ?? x.name });
    return out; }, [tab]) ?? [];
  return (<>
    <BackBar title={t('trash')} />
    <div className="tabs">{(['trash', 'archiveTitle'] as const).map(k => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k)}</button>)}</div>
    {items.length === 0 && <p className="sub">{t('trashEmpty')}</p>}
    <div className="list" style={{ marginTop: 0 }}>{items.map(x => (
      <div key={x.key + x.id} className="card row"><div className="t"><strong>{x.title}</strong><small>{x.key}</small></div>
        <button className="btn ghost" onClick={() => tab === 'trash' ? R[x.key].restore(x.id) : R[x.key].unarchive(x.id)}>{t('restore')}</button>
        {tab === 'trash' && <button className="btn ghost danger" onClick={() => { if (window.confirm(t('confirmPurge'))) R[x.key].purge(x.id); }}>{t('purge')}</button>}</div>))}</div>
  </>);
}
