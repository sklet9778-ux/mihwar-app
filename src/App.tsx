import { Component, useEffect, type ReactNode } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { Home, CalendarCheck, Plus, LayoutGrid, ListChecks, Target, Repeat, MoonStar, GraduationCap, Sparkles, Briefcase, PenLine, BookMarked } from 'lucide-react';
import { useLang, useT } from './i18n/i18n';
import { useUI } from './ui/store';
import { Sheet } from './ui/Sheet';
import { NotFound } from './ui/Bits';
import { Runners } from './Runners';
import { HomePage } from './features/HomePage';
import { TasksPage } from './features/tasks/TasksPage';
import { TaskSheet } from './features/tasks/TaskSheet';
import { MorePage } from './features/MorePage';
import { GenericDetail } from './features/generic/GenericDetail';
import { GenericSheet } from './features/generic/GenericSheet';
import { LearningPage } from './features/learning/LearningPage';
import { PathDetail } from './features/learning/PathDetail';
import { SkillsPage, SkillDetail } from './features/skills/SkillsPage';
import { ProjectsPage, ProjectDetail } from './features/projects/ProjectsPage';
import { LibraryPage } from './features/library/LibraryPage';
import { SpacePage } from './features/space/SpacePage';
import { SectionsPage, SectionView } from './features/sections/SectionsPage';
import { SearchPage } from './features/search/SearchPage';
import { TrashPage } from './features/trash/TrashPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { TimePage } from './features/time/TimePage';
import { StatsPage } from './features/stats/StatsPage';
import { DataPage } from './features/data/DataPage';
import { GoalsPage } from './features/goals/GoalsPage';
import { GoalDetail } from './features/goals/GoalDetail';
import { GoalSheet } from './features/goals/GoalSheet';
import { HabitsPage } from './features/habits/HabitsPage';
import { HabitDetail } from './features/habits/HabitDetail';
import { HabitSheet } from './features/habits/HabitSheet';
import { WorshipPage } from './features/worship/WorshipPage';

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <ErrorFallback />;
  }
}
function ErrorFallback() {
  const t = useT();
  return (
    <div className="empty" role="alert">
      <h3>{t('errorTitle')}</h3><p>{t('errorHint')}</p>
      <button className="btn" onClick={() => location.reload()}>{t('reload')}</button>
    </div>
  );
}

function Shell() {
  const t = useT(); const lang = useLang(s => s.lang);
  const { addOpen, setAdd, taskEdit, editTask, goalEdit, editGoal, habitEdit, editHabit, generic, editGeneric, toast, hideToast } = useUI();
  const loc = useLocation();
  useEffect(() => { editTask(null); editGoal(null); editHabit(null); editGeneric(null); setAdd(false); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const nav = useNavigate(); const go = (to: string) => { setAdd(false); nav(to); };
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  return (
    <div className="app">
      <main className="main">
        <ErrorBoundary key={loc.pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/planning" element={<TasksPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/goals/:id" element={<GoalDetail />} />
            <Route path="/habits" element={<HabitsPage />} />
            <Route path="/habits/:id" element={<HabitDetail />} />
            <Route path="/worship" element={<WorshipPage />} />
            <Route path="/worship/:id" element={<HabitDetail />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/learning/:id" element={<PathDetail />} />
            <Route path="/skills" element={<SkillsPage />} />
            <Route path="/skills/:id" element={<SkillDetail />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/library" element={<LibraryPage />} />
            {/* Notes live in the personal space; keep old /notes links working. */}
            <Route path="/notes" element={<Navigate to="/space" replace />} />
            <Route path="/notes/:id" element={<GenericDetail kind="notes" />} />
            <Route path="/space" element={<SpacePage />} />
            <Route path="/time" element={<TimePage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/sections" element={<SectionsPage />} />
            <Route path="/s/:id" element={<SectionView />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/trash" element={<TrashPage />} />
            <Route path="/data" element={<DataPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/more" element={<MorePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <nav className="nav">
        <NavLink to="/" end><Home size={22} />{t('home')}</NavLink>
        <NavLink to="/planning"><CalendarCheck size={22} />{t('planning')}</NavLink>
        <button className="fab" onClick={() => setAdd(true)} aria-label={t('add')}><Plus /></button>
        <NavLink to="/habits"><Repeat size={22} />{t('habits')}</NavLink>
        <NavLink to="/more"><LayoutGrid size={22} />{t('allSections')}</NavLink>
      </nav>
      {addOpen && (
        <Sheet title={t('add')} onClose={() => setAdd(false)}>
          <div className="list" style={{ marginTop: 0 }}>
            <button className="opt" onClick={() => editTask('new')}><ListChecks size={20} />{t('task')}</button>
            <button className="opt" onClick={() => editGoal('new')}><Target size={20} />{t('goal')}</button>
            <button className="opt" onClick={() => editHabit('new')}><Repeat size={20} />{t('habit')}</button>
            <button className="opt" onClick={() => editHabit('new-worship')}><MoonStar size={20} />{t('worship')}</button>
            <button className="opt" onClick={() => go('/learning?new=1')}><GraduationCap size={20} />{t('path')}</button>
            <button className="opt" onClick={() => go('/skills?new=1')}><Sparkles size={20} />{t('skill')}</button>
            <button className="opt" onClick={() => go('/projects?new=1')}><Briefcase size={20} />{t('project')}</button>
            <button className="opt" onClick={() => go('/space?new=1')}><PenLine size={20} />{t('note')}</button>
            <button className="opt" onClick={() => go('/library?new=1')}><BookMarked size={20} />{t('resource')}</button>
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
export default function App() { return <BrowserRouter basename={import.meta.env.BASE_URL}><Shell /></BrowserRouter>; }
