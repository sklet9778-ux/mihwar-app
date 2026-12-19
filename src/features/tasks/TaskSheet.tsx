import { useState } from 'react';
import { Sheet } from '../../ui/Sheet';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { repos } from '../../db/repo';
import type { Priority, Task } from '../../db/schema';

export function TaskSheet({ task }: { task: Task | 'new' }) {
  const t = useT();
  const { editTask, showToast } = useUI();
  const cur = task === 'new' ? null : task;
  const [title, setTitle] = useState(cur?.title ?? '');
  const [due, setDue] = useState(cur?.dueDate ?? '');
  const [pri, setPri] = useState<Priority>(cur?.priority ?? 'medium');
  const [err, setErr] = useState(false);

  async function save() {
    if (!title.trim()) { setErr(true); return; }
    try {
      if (cur) await repos.tasks.update(cur.id, { title: title.trim(), dueDate: due || undefined, priority: pri });
      else await repos.tasks.create({ title: title.trim(), dueDate: due || undefined, priority: pri, status: 'todo', tagIds: [], order: Date.now() });
      editTask(null); showToast(t('taskSaved'));
    } catch { showToast(t('storageError')); }
  }
  return (
    <Sheet title={cur ? t('editTask') : t('newTask')} onClose={() => editTask(null)}>
      <label className="field"><span>{t('title')}</span>
        <input className="input" value={title} autoFocus onChange={e => { setTitle(e.target.value); setErr(false); }} /></label>
      {err && <p className="err">{t('needTitle')}</p>}
      <label className="field"><span>{t('dueDate')}</span>
        <input className="input" type="date" value={due} onChange={e => setDue(e.target.value)} /></label>
      <label className="field"><span>{t('priority')}</span>
        <select className="input" value={pri} onChange={e => setPri(e.target.value as Priority)}>
          <option value="low">{t('low')}</option><option value="medium">{t('medium')}</option><option value="high">{t('high')}</option>
        </select></label>
      <div className="actions">
        <button className="btn ghost" onClick={() => editTask(null)}>{t('cancel')}</button>
        <button className="btn" onClick={save}>{t('save')}</button>
      </div>
    </Sheet>
  );
}
