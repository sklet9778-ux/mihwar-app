import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { repos } from '../../db/repo';
import { useT, type Key } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Loading } from '../../ui/Bits';

/** Every record type that can land in trash/archive, with its display label. */
export const TRASH_TYPES: { key: string; label: Key; repo: any }[] = [
  { key: 'tasks', label: 'task', repo: repos.tasks },
  { key: 'goals', label: 'goal', repo: repos.goals },
  { key: 'milestones', label: 'milestone', repo: repos.milestones },
  { key: 'achievements', label: 'achievement', repo: repos.achievements },
  { key: 'habits', label: 'habit', repo: repos.habits },
  { key: 'habitLogs', label: 'habitLog', repo: repos.habitLogs },
  { key: 'timeSessions', label: 'session', repo: repos.timeSessions },
  { key: 'paths', label: 'path', repo: repos.paths },
  { key: 'courses', label: 'courseItem', repo: repos.courses },
  { key: 'lessons', label: 'lesson', repo: repos.lessons },
  { key: 'skills', label: 'skill', repo: repos.skills },
  { key: 'projects', label: 'project', repo: repos.projects },
  { key: 'notes', label: 'note', repo: repos.notes },
  { key: 'library', label: 'source', repo: repos.library },
  { key: 'sections', label: 'section', repo: repos.sections },
  { key: 'tags', label: 'tag', repo: repos.tags },
  { key: 'reminders', label: 'reminder', repo: repos.reminders },
];
export const trashTitle = (x: any): string =>
  x.title ?? x.name ?? x.text ?? x.activity ?? x.date ??
  (x.startedAt ? format(x.startedAt, 'yyyy-MM-dd HH:mm') : x.id);

export function TrashPage() {
  const t = useT(); const { showToast } = useUI();
  const [tab, setTab] = useState<'trash' | 'archiveTitle'>('trash');
  const items = useLiveQuery(async () => {
    const out: { key: string; label: Key; repo: any; id: string; title: string }[] = [];
    for (const { key, label, repo } of TRASH_TYPES)
      for (const x of await repo.list(tab === 'trash' ? { deleted: true } : { archived: true }))
        out.push({ key, label, repo, id: x.id, title: trashTitle(x) });
    return out;
  }, [tab]);
  // Restoring always returns the item to the active state (clears deleted + archived).
  const restore = (x: { repo: any; id: string }) => attempt(async () => {
    await x.repo.restore(x.id); await x.repo.unarchive(x.id); showToast(t('restored'));
  });
  const purge = (x: { repo: any; id: string }) => {
    if (window.confirm(t('confirmPurge')))
      attempt(async () => { await x.repo.purge(x.id); showToast(t('purged')); });
  };
  return (<>
    <BackBar title={t('trash')} />
    <div className="tabs">{(['trash', 'archiveTitle'] as const).map(k => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k)}</button>)}</div>
    {items === undefined ? <Loading /> : items.length === 0 && <p className="sub">{t('trashEmpty')}</p>}
    <div className="list" style={{ marginTop: 0 }}>{(items ?? []).map(x => (
      <div key={x.key + x.id} className="card row"><div className="t"><strong>{x.title}</strong><small>{t(x.label)}</small></div>
        <button className="btn ghost" onClick={() => restore(x)}>{t('restore')}</button>
        {tab === 'trash' && <button className="btn ghost danger" onClick={() => purge(x)}>{t('purge')}</button>}</div>))}</div>
  </>);
}
