import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Home, ListChecks, Repeat, MoonStar, Target, GraduationCap, Sparkles, Briefcase,
  PenLine, BookMarked, Timer, BarChart3, Folder, Layers, Search, Archive, Settings,
} from 'lucide-react';
import { useT, type Key } from '../i18n/i18n';
import { repos } from '../db/repo';
import { Loading } from '../ui/Bits';

/** Every area of the app, Notion-style: one clear grid, nothing buried. */
const AREAS: { to: string; icon: React.ReactNode; label: Key }[] = [
  { to: '/', icon: <Home size={24} />, label: 'home' },
  { to: '/planning', icon: <ListChecks size={24} />, label: 'planning' },
  { to: '/habits', icon: <Repeat size={24} />, label: 'habits' },
  { to: '/worship', icon: <MoonStar size={24} />, label: 'worship' },
  { to: '/goals', icon: <Target size={24} />, label: 'goals' },
  { to: '/learning', icon: <GraduationCap size={24} />, label: 'learning' },
  { to: '/skills', icon: <Sparkles size={24} />, label: 'skills' },
  { to: '/projects', icon: <Briefcase size={24} />, label: 'projects' },
  { to: '/space', icon: <PenLine size={24} />, label: 'space' },
  { to: '/library', icon: <BookMarked size={24} />, label: 'library' },
  { to: '/time', icon: <Timer size={24} />, label: 'time' },
  { to: '/stats', icon: <BarChart3 size={24} />, label: 'stats' },
  { to: '/sections', icon: <Layers size={24} />, label: 'sections' },
  { to: '/search', icon: <Search size={24} />, label: 'search2' },
  { to: '/trash', icon: <Archive size={24} />, label: 'trash' },
  { to: '/settings', icon: <Settings size={24} />, label: 'settings' },
];

export function MorePage() {
  const t = useT();
  const secsQ = useLiveQuery(() => repos.sections.list(), []);
  const secs = (secsQ ?? []).filter(s => !s.parentId && !s.hidden).sort((a, b) => a.order - b.order);
  const Tile = ({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) => (
    <Link to={to} className="card tile">{icon}<strong>{label}</strong></Link>
  );
  return (<>
    <h1>{t('allSections')}</h1>
    <p className="sub">{t('sectionsHint')}</p>
    <div className="tiles">
      {AREAS.map(a => <Tile key={a.to} to={a.to} icon={a.icon} label={t(a.label)} />)}
    </div>
    <h3 style={{ margin: '24px 0 8px' }}>{t('sections')}</h3>
    {secsQ === undefined ? <Loading /> : secs.length === 0 ? (
      <div className="list" style={{ marginTop: 0 }}>
        <Link to="/sections" className="card row sec"><Layers size={20} /><span className="t"><strong>{t('manageSections')}</strong></span></Link>
      </div>
    ) : (
      <div className="tiles">
        {secs.map(s => <Tile key={s.id} to={'/s/' + s.id} icon={<Folder size={24} />} label={s.name} />)}
        <Tile to="/sections" icon={<Layers size={24} />} label={t('manageSections')} />
      </div>
    )}
  </>);
}
