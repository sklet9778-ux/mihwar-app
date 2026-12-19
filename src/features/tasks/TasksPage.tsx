import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Circle, CheckCircle2, Trash2, ListChecks } from 'lucide-react';
import { format } from 'date-fns';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import type { Task } from '../../db/schema';

const todayStr = () => format(new Date(), 'yyyy-MM-dd');

export function TasksPage() {
  const t = useT();
  const { editTask, showToast } = useUI();
  const tasks = useLiveQuery(() => repos.tasks.list(), []) ?? [];
  const [tab, setTab] = useState<'today' | 'all' | 'done'>('all');
  const [q, setQ] = useState('');
  const td = todayStr();

  const shown = tasks
    .filter(x => tab === 'done' ? x.status === 'done' : x.status !== 'done')
    .filter(x => tab !== 'today' || (x.dueDate && x.dueDate <= td))
    .filter(x => !q.trim() || x.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.order - b.order);

  const toggle = (x: Task) => repos.tasks.update(x.id, x.status === 'done'
    ? { status: 'todo', completedAt: null } : { status: 'done', completedAt: Date.now() });
  const del = async (x: Task) => { await repos.tasks.remove(x.id); showToast(t('taskDeleted'), () => repos.tasks.restore(x.id)); };

  return (
    <>
      <h1>{t('planning')}</h1>
      <input className="input" placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} />
      <div className="tabs" style={{ marginTop: 12 }}>
        {(['all', 'today', 'done'] as const).map(k => (
          <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t(k)}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="empty"><ListChecks size={40} strokeWidth={1.5} /><h3>{t('emptyTasks')}</h3><p>{t('emptyTasksHint')}</p>
          <button className="btn" onClick={() => editTask('new')}>{t('addTask')}</button></div>
      ) : (
        <div className="list">
          {shown.map(x => (
            <div key={x.id} className={'card row' + (x.status === 'done' ? ' done' : '')}>
              <button className="check" onClick={() => toggle(x)} aria-label="toggle">
                {x.status === 'done' ? <CheckCircle2 /> : <Circle />}</button>
              <button className="t" onClick={() => editTask(x)}>
                <strong>{x.title}</strong>
                {x.dueDate && <small className={x.dueDate < td && x.status !== 'done' ? 'late' : ''}>{x.dueDate}</small>}
              </button>
              <span className={'pri ' + x.priority} />
              <button className="check" onClick={() => del(x)} aria-label={t('delete')}><Trash2 size={18} /></button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
