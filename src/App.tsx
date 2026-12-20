import { useEffect } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { Home, CalendarCheck, Plus, BookMarked, Menu, ListChecks, Target, Repeat, Timer, Briefcase, Sparkles, PenLine, BookOpen, GraduationCap } from 'lucide-react';
import { useLang, useT } from './i18n/i18n';
import { useUI } from './ui/store';
import { Sheet } from './ui/Sheet';
import { HomePage } from './features/HomePage';
import { TasksPage } from './features/tasks/TasksPage';
import { TaskSheet } from './features/tasks/TaskSheet';
import { MorePage } from './features/MorePage';
import { KINDS } from './features/generic/kinds';
import { GenericPage } from './features/generic/GenericPage';
import { GenericDetail } from './features/generic/GenericDetail';
import { GenericSheet } from './features/generic/GenericSheet';
import { PathDetail } from './features/learning/PathDetail';
import { TimePage } from './features/time/TimePage';
import { StatsPage } from './features/stats/StatsPage';
import { DataPage } from './features/data/DataPage';
import { GoalsPage } from './features/goals/GoalsPage';
import { GoalDetail } from './features/goals/GoalDetail';
import { GoalSheet } from './features/goals/GoalSheet';
import { HabitsPage } from './features/habits/HabitsPage';
import { HabitDetail } from './features/habits/HabitDetail';
import { HabitSheet } from './features/habits/HabitSheet';

function Shell() {
  const t = useT(); const lang = useLang(s => s.lang);
  const { addOpen, setAdd, taskEdit, editTask, goalEdit, editGoal, habitEdit, editHabit, generic, editGeneric, toast, hideToast } = useUI();
  const loc = useLocation();
  useEffect(() => { editTask(null); editGoal(null); editHabit(null); setAdd(false); }, [loc.pathname]);
  const nav = useNavigate(); const go = (to: string) => { setAdd(false); nav(to); };
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  return (
    <div className="app">
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/planning" element={<TasksPage />} />
          {Object.values(KINDS).flatMap(k => [
            <Route key={k.id} path={k.base} element={<GenericPage kind={k.id} />} />,
            <Route key={k.id + 'd'} path={k.base + '/:id'} element={k.id === 'paths' ? <PathDetail /> : <GenericDetail kind={k.id} />} />])}
          <Route path="/time" element={<TimePage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/goals/:id" element={<GoalDetail />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/habits/:id" element={<HabitDetail />} />
          <Route path="/time" element={<TimePage />} />
          <Route path="/learning" element={<LearningPage />} />
          <Route path="/learning/:id" element={<PathDetail />} />
          <Route path="/skills" element={<SkillsPage />} />
          <Route path="/skills/:id" element={<SkillDetail />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetail />} />
          <Route path="/space" element={<SpacePage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/sections" element={<SectionsPage />} />
          <Route path="/s/:id" element={<SectionView />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
      <nav className="nav">
        <NavLink to="/" end><Home size={22} />{t('home')}</NavLink>
        <NavLink to="/planning"><CalendarCheck size={22} />{t('planning')}</NavLink>
        <button className="fab" onClick={() => setAdd(true)} aria-label={t('add')}><Plus /></button>
        <NavLink to="/library"><BookMarked size={22} />{t('library')}</NavLink>
        <NavLink to="/more"><Menu size={22} />{t('more')}</NavLink>
      </nav>
      {addOpen && (
        <Sheet title={t('add')} onClose={() => setAdd(false)}>
          <div className="list" style={{ marginTop: 0 }}>
            <button className="opt" onClick={() => editTask('new')}><ListChecks size={20} />{t('task')}</button>
            <button className="opt" onClick={() => editGoal('new')}><Target size={20} />{t('goal')}</button>
            <button className="opt" onClick={() => editHabit('new')}><Repeat size={20} />{t('habit')}</button>
            {Object.values(KINDS).map(k => { const Ic = k.icon; return (
              <button key={k.id} className="opt" onClick={() => editGeneric({ kind: k.id, rec: 'new' })}><Ic size={20} />{t(k.single)}</button>); })}
          </div>
        </Sheet>
      )}
      {taskEdit && <TaskSheet task={taskEdit} />}
      {goalEdit && <GoalSheet goal={goalEdit} />}
      {habitEdit && <HabitSheet habit={habitEdit} />}
      {generic && <GenericSheet kindId={generic.kind} rec={generic.rec} />}
      <Runners />
      {toast && (
        <div className="toast" role="status"><span>{toast.msg}</span>
          {toast.undo && <button onClick={() => { toast.undo!(); hideToast(); }}>{t('undo')}</button>}</div>
      )}
    </div>
  );
}
export default function App() { return <BrowserRouter><Shell /></BrowserRouter>; }
