import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { repos } from '../../db/repo';
import { pathOf } from '../../db/entities';
import { useT } from '../../i18n/i18n';
import { BackBar, Loading } from '../../ui/Bits';

export function SearchPage() {
  const t = useT(); const nav = useNavigate(); const [q, setQ] = useState('');
  const res = useLiveQuery(async () => {
    if (!q.trim()) return [];
    const src: [string, any, string[]][] = [['task', repos.tasks, ['title', 'description']], ['goal', repos.goals, ['title', 'description']], ['habit', repos.habits, ['title']],
      ['project', repos.projects, ['title', 'description']], ['skill', repos.skills, ['title']], ['note', repos.notes, ['title', 'body']], ['library', repos.library, ['title', 'description', 'url']], ['path', repos.paths, ['title', 'description']]];
    const out: { type: string; id: string; title: string }[] = [];
    for (const [type, repo, f] of src) for (const x of await repo.search(q, f)) out.push({ type, id: x.id, title: x.title });
    return out; }, [q]);
  const label = (ty: string) => t((ty === 'library' ? 'source' : ty) as any);
  return (<>
    <BackBar title={t('search2')} />
    <input className="input" autoFocus aria-label={t('searchAll')} placeholder={t('searchAll')} value={q} onChange={e => setQ(e.target.value)} />
    {q.trim() && res === undefined && <Loading />}
    <div className="list">{(res ?? []).map(x => <button key={x.type + x.id} className="card row" onClick={() => nav(pathOf(x.type, x.id))}><span className="t"><strong>{x.title}</strong><small>{label(x.type)}</small></span></button>)}</div>
    {q.trim() && res !== undefined && res.length === 0 && <p className="sub" style={{ marginTop: 12 }}>{t('noResults')}</p>}
  </>);
}
