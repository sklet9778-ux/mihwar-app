import { FormSheet } from '../../ui/FormSheet';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { repos } from '../../db/repo';
import type { Goal } from '../../db/schema';

export function GoalSheet({ goal }: { goal: Goal | 'new' }) {
  const t = useT(); const { editGoal } = useUI(); const cur = goal === 'new' ? null : goal;
  return (
    <FormSheet title={cur ? t('editGoal') : t('newGoal')} onClose={() => editGoal(null)}
      fields={[
        { key: 'title', label: t('title'), type: 'text', required: true },
        { key: 'period', label: t('period'), type: 'select', options: (['year', 'month', 'week', 'custom'] as const).map(p => ({ v: p, l: t(p) })) },
        { key: 'dueDate', label: t('dueDate'), type: 'date' },
        { key: 'manual', label: t('manualProgress'), type: 'number' },
        { key: 'sectionId', label: t('section'), type: 'section' },
      ]}
      initial={{ title: cur?.title ?? '', period: cur?.period ?? 'month', dueDate: cur?.dueDate ?? '', manual: typeof cur?.manualProgress === 'number' ? String(cur.manualProgress) : '', sectionId: cur?.sectionId ?? '' }}
      onSave={async v => {
        const data = { title: v.title.trim(), period: v.period, dueDate: v.dueDate || undefined, manualProgress: v.manual === '' || v.manual == null ? undefined : Number(v.manual), sectionId: v.sectionId || null };
        if (cur) await repos.goals.update(cur.id, data); else await repos.goals.create({ ...data, tagIds: [] });
      }} />
  );
}
