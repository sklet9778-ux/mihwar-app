import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLang, useT } from '../i18n/i18n';

export function BackBar({ title }: { title: string }) {
  const nav = useNavigate(); const t = useT(); const rtl = useLang(s => s.lang) === 'ar';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
      <button className="check" onClick={() => nav(-1)} aria-label={t('back')}>{rtl ? <ArrowRight /> : <ArrowLeft />}</button>
      <h1 style={{ margin: 0 }}>{title}</h1>
    </div>
  );
}
export const Bar = ({ value }: { value: number }) => (<div className="bar"><div style={{ width: value + '%' }} /></div>);
export function Empty({ icon, title, hint, action, onAction }: { icon: React.ReactNode; title: string; hint?: string; action?: string; onAction?: () => void }) {
  return (<div className="empty">{icon}<h3>{title}</h3>{hint && <p>{hint}</p>}{action && <button className="btn" onClick={onAction}>{action}</button>}</div>);
}
/** Shown while a live query is still loading (undefined), so pages don't flash "empty". */
export function Loading() {
  const t = useT();
  return <p className="sub" role="status" style={{ padding: '24px 0' }}>{t('loading')}</p>;
}
/** Detail page state when the record loaded but is missing/deleted (vs still loading). */
export function Gone({ title }: { title: string }) {
  const t = useT(); const nav = useNavigate();
  return (<><BackBar title={title} /><Empty icon={null} title={t('itemGone')} action={t('goHome')} onAction={() => nav('/')} /></>);
}
export function NotFound() {
  const t = useT();
  return (<div className="empty"><h3>{t('notFoundTitle')}</h3><p>{t('notFoundHint')}</p>
    <Link className="btn" to="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>{t('goHome')}</Link></div>);
}
/** Opens a form when the page is visited with ?new=1 (used by the + sheet). */
export function useNewParam() {
  const [sp, setSp] = useSearchParams(); const [open, setOpen] = useState(false);
  useEffect(() => { if (sp.get('new') === '1') { sp.delete('new'); setSp(sp, { replace: true }); setOpen(true); } }, [sp]);
  return [open, setOpen] as const;
}
