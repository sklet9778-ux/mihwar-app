import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
/** Opens a form when the page is visited with ?new=1 (used by the + sheet). */
export function useNewParam() {
  const [sp, setSp] = useSearchParams(); const [open, setOpen] = useState(false);
  useEffect(() => { if (sp.get('new') === '1') { sp.delete('new'); setSp(sp, { replace: true }); setOpen(true); } }, [sp]);
  return [open, setOpen] as const;
}
