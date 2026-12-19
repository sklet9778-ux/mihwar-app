import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { repos } from '../db/repo';
import { useLang, useT } from '../i18n/i18n';

export function HomePage() {
  const t = useT(); const lang = useLang(s => s.lang);
  const tasks = useLiveQuery(() => repos.tasks.list(), []) ?? [];
  const td = format(new Date(), 'yyyy-MM-dd');
  const open = tasks.filter(x => x.status !== 'done');
  const dueToday = open.filter(x => x.dueDate === td).length;
  const late = open.filter(x => x.dueDate && x.dueDate < td).length;
  const doneToday = tasks.filter(x => x.completedAt && format(x.completedAt, 'yyyy-MM-dd') === td).length;
  return (
    <>
      <h1>{t('hello')}</h1>
      <p className="sub">{format(new Date(), 'EEEE d MMMM yyyy', { locale: lang === 'ar' ? ar : enUS })}</p>
      <div className="stats">
        <div className="card stat"><b>{dueToday}</b><span>{t('tasksToday')}</span></div>
        <div className="card stat"><b>{late}</b><span>{t('tasksOverdue')}</span></div>
        <div className="card stat"><b>{doneToday}</b><span>{t('tasksDone')}</span></div>
      </div>
    </>
  );
}
