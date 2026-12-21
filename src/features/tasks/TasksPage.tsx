import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Circle, CheckCircle2, Trash2, ListChecks, Archive, Repeat, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, getDaysInMonth, addMonths, startOfMonth, addDays } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { repos } from '../../db/repo';
import { useLang, useT, type Key } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { Empty, Loading } from '../../ui/Bits';
import { toggleTask } from './logic';
import type { Task } from '../../db/schema';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');
type View = 'today' | 'week' | 'month' | 'list' | 'done';
const VIEWS: [View, Key][] = [['today', 'today'], ['week', 'weekV'], ['month', 'monthV'], ['list', 'listV'], ['done', 'done']];
const byDue = (a: Task, b: Task) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.order - b.order;

export function TasksPage() {
  const t = useT(); const lang = useLang(s => s.lang); const { editTask, showToast } = useUI();
  const allQ = useLiveQuery(() => repos.tasks.list(), []); const all = allQ ?? []; const tags = useLiveQuery(() => repos.tags.list(), []) ?? [];
  const [view, setView] = useState<View>('today'); const [q, setQ] = useState(''); const [tag, setTag] = useState('');
  const [month, setMonth] = useState(startOfMonth(new Date())); const [sel, setSel] = useState(iso(new Date()));
  const td = iso(new Date()); const top = all.filter(x => !x.parentTaskId);
  const match = (x: Task) => (!q.trim() || x.title.toLowerCase().includes(q.trim().toLowerCase())) && (!tag || x.tagIds.includes(tag));
  const open = top.filter(x => x.status !== 'done' && match(x)).sort(byDue);

  const toggle = (x: Task) => attempt(async () => { if (await toggleTask(x)) showToast(t('nextCreated')); });
  const del = (x: Task) => attempt(async () => { await repos.tasks.remove(x.id); showToast(t('taskDeleted'), () => attempt(() => repos.tasks.restore(x.id))); });
  const arch = (x: Task) => attempt(async () => { await repos.tasks.archive(x.id); showToast(t('archived'), () => attempt(() => repos.tasks.unarchive(x.id))); });
  const Row = ({ x }: { x: Task }) => {
    const subs = all.filter(s => s.parentTaskId === x.id);
    return (
      <div className={'card row' + (x.status === 'done' ? ' done' : '')}>
        <button className="check" onClick={() => toggle(x)} aria-label={t('toggleDone')}>{x.status === 'done' ? <CheckCircle2 /> : <Circle />}</button>
        <button className="t" onClick={() => editTask(x)}><strong>{x.title}</strong>
          <small className={x.dueDate && x.dueDate < td && x.status !== 'done' ? 'late' : ''}>{x.dueDate ?? ''}{subs.length ? ` · ${subs.filter(s => s.status === 'done').length}/${subs.length}` : ''}</small></button>
        {x.rrule && <Repeat size={14} color="var(--text2)" />}<span className={'pri ' + x.priority} />
        <button className="check" onClick={() => arch(x)} aria-label={t('archive')}><Archive size={18} /></button>
        <button className="check" onClick={() => del(x)} aria-label={t('delete')}><Trash2 size={18} /></button>
      </div>);
  };
  const List = ({ items }: { items: Task[] }) => <div className="list">{items.map(x => <Row key={x.id} x={x} />)}</div>;

  let body: React.ReactNode;
  if (view === 'done') { const d = top.filter(x => x.status === 'done' && match(x)); body = d.length ? <List items={d} /> : null; }
  else if (view === 'list') body = open.length ? <List items={open} /> : null;
  else if (view === 'today') { const d = open.filter(x => x.dueDate && x.dueDate <= td); body = d.length ? <List items={d} /> : null; }
  else if (view === 'week') {
    const days = Array.from({ length: 7 }, (_, i) => iso(addDays(new Date(), i))); const late = open.filter(x => x.dueDate && x.dueDate < td);
    const groups: [string, Task[]][] = [[t('overdue'), late], ...days.map(d => [d, open.filter(x => x.dueDate === d)] as [string, Task[]])].filter(g => g[1].length) as [string, Task[]][];
    body = groups.length ? <>{groups.map(([k, v]) => <div key={k}><h3 style={{ margin: '16px 0 0' }}>{k}</h3><List items={v} /></div>)}</> : null;
  } else {
    const first = startOfMonth(month); const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: getDaysInMonth(month) }, (_, i) => i + 1)];
    const key = (d: number) => iso(new Date(month.getFullYear(), month.getMonth(), d)); const cnt = (k: string) => top.filter(x => x.dueDate === k && x.status !== 'done' && match(x)).length;
    const Prev = lang === 'ar' ? ChevronRight : ChevronLeft; const Next = lang === 'ar' ? ChevronLeft : ChevronRight;
    body = (<>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '8px 0' }}>
        <button className="check" aria-label={t('prevMonth')} onClick={() => setMonth(addMonths(month, -1))}><Prev /></button>
        <strong>{format(month, 'MMMM yyyy', { locale: lang === 'ar' ? ar : enUS })}</strong>
        <button className="check" aria-label={t('nextMonth')} onClick={() => setMonth(addMonths(month, 1))}><Next /></button></div>
      <div className="grid28" style={{ marginBottom: 4 }}>{[0, 1, 2, 3, 4, 5, 6].map(d => <small key={d} style={{ textAlign: 'center', color: 'var(--text2)' }}>{t(('d' + d) as Key)}</small>)}</div>
      <div className="grid28">{cells.map((d, i) => d === null ? <span key={i} /> : (
        <button key={i} className={'dot sch' + (key(d) === sel ? ' on' : '')} style={key(d) === td ? { borderColor: 'var(--pink-ink)' } : undefined} onClick={() => setSel(key(d))}>
          {d}{cnt(key(d)) > 0 && <small style={{ display: 'block', fontSize: 10, lineHeight: 1 }}>●{cnt(key(d))}</small>}</button>))}</div>
      <List items={top.filter(x => x.dueDate === sel && match(x))} />
    </>);
  }
  return (
    <>
      <h1>{t('planning')}</h1>
      <input className="input" placeholder={t('search')} value={q} onChange={e => setQ(e.target.value)} />
      <div className="tabs" style={{ marginTop: 12, flexWrap: 'wrap' }}>{VIEWS.map(([k, l]) => <button key={k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{t(l)}</button>)}</div>
      {tags.length > 0 && <div className="tabs" style={{ flexWrap: 'wrap' }}><button className={'chip' + (!tag ? ' on' : '')} onClick={() => setTag('')}>{t('all')}</button>
        {tags.map(g => <button key={g.id} className={'chip' + (tag === g.id ? ' on' : '')} onClick={() => setTag(tag === g.id ? '' : g.id)}>{g.name}</button>)}</div>}
      {allQ === undefined ? <Loading /> : body ?? <Empty icon={<ListChecks size={40} strokeWidth={1.5} />} title={t('emptyTasks')} hint={t('emptyTasksHint')} action={t('addTask')} onAction={() => editTask('new')} />}
    </>
  );
}
