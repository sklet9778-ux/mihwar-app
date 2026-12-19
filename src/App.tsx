import { useEffect } from 'react';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Home, CalendarCheck, Plus, BookMarked, Menu, ListChecks } from 'lucide-react';
import { useLang, useT } from './i18n/i18n';
import { useUI } from './ui/store';
import { Sheet } from './ui/Sheet';
import { HomePage } from './features/HomePage';
import { TasksPage } from './features/tasks/TasksPage';
import { TaskSheet } from './features/tasks/TaskSheet';
import { MorePage, LibraryPage } from './features/MorePage';

function Shell() {
  const t = useT(); const lang = useLang(s => s.lang);
  const { addOpen, setAdd, taskEdit, editTask, toast, hideToast } = useUI();
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);
  return (
    <div className="app">
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/planning" element={<TasksPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/more" element={<MorePage />} />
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
          <button className="opt" onClick={() => editTask('new')}><ListChecks size={20} />{t('task')}</button>
          <p className="sub" style={{ marginTop: 12 }}>{t('soon')}</p>
        </Sheet>
      )}
      {taskEdit && <TaskSheet task={taskEdit} />}
      {toast && (
        <div className="toast" role="status"><span>{toast.msg}</span>
          {toast.undo && <button onClick={() => { toast.undo!(); hideToast(); }}>{t('undo')}</button>}</div>
      )}
    </div>
  );
}
export default function App() { return <BrowserRouter><Shell /></BrowserRouter>; }
