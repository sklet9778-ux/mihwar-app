import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { Circle, CheckCircle2, X } from 'lucide-react';
import { FormSheet } from '../../ui/FormSheet';
import { useT, type Key } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { FREQS } from '../../domain/recurrence';
import { LinkedItems } from '../links/LinkedItems';
import type { Reminder, Task } from '../../db/schema';

function Subtasks({ parentId }: { parentId: string }) {
  const t = useT(); const [title, setTitle] = useState('');
  const subs = useLiveQuery(() => db.table<Task>('tasks').where('parentTaskId').equals(parentId).filter(x => !x.deletedAt).toArray(), [parentId]) ?? [];
  const add = () => { if (title.trim()) attempt(async () => { await repos.tasks.create({ title: title.trim(), priority: 'medium', status: 'todo', parentTaskId: parentId, tagIds: [], order: Date.now() }); setTitle(''); }); };
  return (
    <div className="field"><span>{t('subtasks')}</span>
      {subs.map(s => (<div key={s.id} className={'row' + (s.status === 'done' ? ' done' : '')} style={{ padding: 0, minHeight: 44 }}>
        <button type="button" className="check" aria-label={t('toggleDone')} onClick={() => attempt(() => repos.tasks.update(s.id, s.status === 'done' ? { status: 'todo', completedAt: null } : { status: 'done', completedAt: Date.now() }))}>{s.status === 'done' ? <CheckCircle2 /> : <Circle />}</button>
        <div className="t"><strong>{s.title}</strong></div>
        <button type="button" className="check" aria-label={t('delete')} onClick={() => attempt(() => repos.tasks.remove(s.id))}><X size={16} /></button></div>))}
      <div style={{ display: 'flex', gap: 8 }}><input className="input" aria-label={t('addSubtask')} placeholder={t('addSubtask')} value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
        <button type="button" className="btn" aria-label={t('addSubtask')} onClick={add}>+</button></div></div>
  );
}
export function TaskSheet({ task }: { task: Task | 'new' }) {
  const t = useT(); const { editTask } = useUI(); const cur = task === 'new' ? null : task;
  const rem = useLiveQuery(async () => cur ? ((await db.table<Reminder>('reminders').filter(r => r.entityId === cur.id && !r.deletedAt).first()) ?? null) : null, [cur?.id]);
  if (rem === undefined) return null;
  return (
    <FormSheet title={cur ? t('editTask') : t('newTask')} onClose={() => editTask(null)}
      fields={[
        { key: 'title', label: t('title'), type: 'text', required: true },
        { key: 'startDate', label: t('startDate'), type: 'date' },
        { key: 'dueDate', label: t('dueDate'), type: 'date' },
        { key: 'priority', label: t('priority'), type: 'select', options: [{ v: 'low', l: t('low') }, { v: 'medium', l: t('medium') }, { v: 'high', l: t('high') }] },
        { key: 'repeat', label: t('repeat'), type: 'select', options: [{ v: '', l: t('noRepeat') }, ...FREQS.map(f => ({ v: f, l: t(f.toLowerCase() as Key) }))] },
        { key: 'remindAt', label: t('remindAt'), type: 'datetime' },
        { key: 'sectionId', label: t('section'), type: 'section' },
        { key: 'tagIds', label: t('tags'), type: 'tags' },
      ]}
      initial={{ title: cur?.title ?? '', startDate: cur?.startDate ?? '', dueDate: cur?.dueDate ?? '', priority: cur?.priority ?? 'medium', repeat: cur?.rrule?.replace('FREQ=', '').split(';')[0] ?? '',
        sectionId: cur?.sectionId ?? '', tagIds: cur?.tagIds ?? [], remindAt: rem && rem.enabled ? format(rem.fireAt, "yyyy-MM-dd'T'HH:mm") : '' }}
      onSave={async v => {
        const data = { title: v.title.trim(), startDate: v.startDate || undefined, dueDate: v.dueDate || undefined, priority: v.priority, rrule: v.repeat ? 'FREQ=' + v.repeat : undefined, sectionId: v.sectionId || null, tagIds: v.tagIds ?? [] };
        const saved = cur ? (await repos.tasks.update(cur.id, data), cur) : await repos.tasks.create({ ...data, status: 'todo', order: Date.now() });
        if (v.remindAt) {
          const fireAt = new Date(v.remindAt).getTime();
          if (rem) await repos.reminders.update(rem.id, { fireAt, enabled: true, title: data.title });
          else await repos.reminders.create({ entityType: 'task', entityId: saved.id, title: data.title, fireAt, enabled: true, syncedToServer: false });
        } else if (rem && rem.enabled) await repos.reminders.update(rem.id, { enabled: false });
      }}>
      {cur && <><Subtasks parentId={cur.id} /><LinkedItems me={{ type: 'task', id: cur.id }} /></>}
    </FormSheet>
  );
}
