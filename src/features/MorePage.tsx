import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Target, Repeat, Timer, GraduationCap, Sparkles, Briefcase, PenLine, BarChart3, Folder, Layers, Search, Archive, Settings, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLang, useT } from '../i18n/i18n';
import { repos } from '../db/repo';
import { Loading } from '../ui/Bits';

export function MorePage() {
  const t = useT(); const lang = useLang(s => s.lang); const Arrow = lang === 'ar' ? ChevronLeft : ChevronRight;
  const secsQ = useLiveQuery(() => repos.sections.list(), []);
  const secs = (secsQ ?? []).filter(s => !s.parentId && !s.hidden).sort((a, b) => a.order - b.order);
  const Row = ({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) => (<Link to={to} className="card row sec">{icon}<span className="t"><strong>{label}</strong></span><Arrow size={18} /></Link>);
  return (<>
    <h1>{t('more')}</h1>
    <div className="list" style={{ marginTop: 8 }}>
      <Row to="/goals" icon={<Target size={20} />} label={t('goals')} /><Row to="/habits" icon={<Repeat size={20} />} label={t('habits')} />
      <Row to="/time" icon={<Timer size={20} />} label={t('time')} /><Row to="/learning" icon={<GraduationCap size={20} />} label={t('learning')} />
      <Row to="/skills" icon={<Sparkles size={20} />} label={t('skills')} /><Row to="/projects" icon={<Briefcase size={20} />} label={t('projects')} />
      <Row to="/space" icon={<PenLine size={20} />} label={t('space')} /><Row to="/stats" icon={<BarChart3 size={20} />} label={t('stats')} />
    </div>
    <h3 style={{ margin: '24px 0 8px' }}>{t('sections')}</h3>
    <div className="list" style={{ marginTop: 0 }}>
      {secsQ === undefined ? <Loading /> : secs.map(s => <Row key={s.id} to={'/s/' + s.id} icon={<Folder size={20} />} label={s.name} />)}
      <Row to="/sections" icon={<Layers size={20} />} label={t('manageSections')} />
    </div>
    <div className="list" style={{ marginTop: 24 }}>
      <Row to="/search" icon={<Search size={20} />} label={t('search2')} /><Row to="/trash" icon={<Archive size={20} />} label={t('trash') + ' / ' + t('archiveTitle')} />
      <Row to="/settings" icon={<Settings size={20} />} label={t('settings')} />
    </div>
  </>);
}
