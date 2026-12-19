import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { FormSheet } from '../../ui/FormSheet';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import type { Reminder, Task } from '../../db/schema';

export function TaskSheet({ task }: { task: Task | 'new' }) {
  const t = useT(); const { editTask } = useUI(); const cur = task === 'new' ? null : task;
  const rem = useLiveQuery(async () => cur ? ((await db.table<Reminder>('reminders').filter(r => r.entityId === cur.id && !r.deletedAt).first()) ?? null) : null, [cur?.id]);
  if (rem === undefined) return null;
  return (
    <FormSheet title={cur ? t('editTask') : t('newTask')} onClose={() => editTask(null)}
      fields={[
        { key: 'title', label: t('title'), type: 'text', required: true },
        { key: 'dueDate', label: t('dueDate'), type: 'date' },
        { key: 'priority', label: t('priority'), type: 'select', options: [{ v: 'low', l: t('low') }, { v: 'medium', l: t('medium') }, { v: 'high', l: t('high') }] },
        { key: 'remindAt', label: t('remindAt'), type: 'datetime' },
        { key: 'sectionId', label: t('section'), type: 'section' },
        { key: 'tagIds', label: t('tags'), type: 'tags' },
      ]}
      initial={{ title: cur?.title ?? '', dueDate: cur?.dueDate ?? '', priority: cur?.priority ?? 'medium', sectionId: cur?.sectionId ?? '', tagIds: cur?.tagIds ?? [],
        remindAt: rem && rem.enabled ? format(rem.fireAt, "yyyy-MM-dd'T'HH:mm") : '' }}
      onSave={async v => {
        const data = { title: v.title.trim(), dueDate: v.dueDate || undefined, priority: v.priority, sectionId: v.sectionId || null, tagIds: v.tagIds ?? [] };
        const saved = cur ? (await repos.tasks.update(cur.id, data), cur) : await repos.tasks.create({ ...data, status: 'todo', order: Date.now() });
        if (v.remindAt) {
          const fireAt = new Date(v.remindAt).getTime();
          if (rem) await repos.reminders.update(rem.id, { fireAt, enabled: true, title: data.title });
          else await repos.reminders.create({ entityType: 'task', entityId: saved.id, title: data.title, fireAt, enabled: true, syncedToServer: false });
        } else if (rem && rem.enabled) await repos.reminders.update(rem.id, { enabled: false });
      }} />
  );
}
