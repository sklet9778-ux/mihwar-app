import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { Target } from 'lucide-react';
import { repos } from '../../db/repo';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { BackBar, Bar, Loading } from '../../ui/Bits';
import { useGoalProgress } from './progress';
import type { Goal } from '../../db/schema';

function GoalCard({ g }: { g: Goal }) {
  const t = useT(); const nav = useNavigate(); const p = useGoalProgress(g);
  return (
    <button className="card" style={{ textAlign: 'start', width: '100%' }} onClick={() => nav('/goals/' + g.id)}>
      <strong>{g.title}</strong>
      <small style={{ display: 'block', color: 'var(--text2)', margin: '2px 0 8px' }}>{t(g.period)}{g.dueDate ? ' · ' + g.dueDate : ''} · {p}%</small>
      <Bar value={p} />
    </button>
  );
}
export function GoalsPage() {
  const t = useT(); const { editGoal } = useUI();
  const goals = useLiveQuery(() => repos.goals.list(), []);
  return (
    <>
      <BackBar title={t('goals')} />
      {goals === undefined ? <Loading /> : goals.length === 0 ? (
        <div className="empty"><Target size={40} strokeWidth={1.5} /><h3>{t('noGoals')}</h3><p>{t('noGoalsHint')}</p>
          <button className="btn" onClick={() => editGoal('new')}>{t('newGoal')}</button></div>
      ) : (<div className="list">{goals.map(g => <GoalCard key={g.id} g={g} />)}</div>)}
    </>
  );
}
