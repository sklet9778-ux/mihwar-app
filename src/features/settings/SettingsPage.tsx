import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useLang, useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar } from '../../ui/Bits';
import { exportAll, importMerge } from '../../db/backup';
import { notify } from '../../ui/notify';
import { PushCard, DriveCard } from './ConnectCards';

export function SettingsPage() {
  const t = useT(); const { lang, set } = useLang(); const { showToast } = useUI();
  const perm = () => ('Notification' in window ? Notification.permission : 'unsupported');
  const [np, setNp] = useState<string>(perm()); const [persisted, setPersisted] = useState<boolean | null>(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null)); }, []);
  const exp = (full = false) => attempt(async () => {
    const f = await exportAll(full); const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/json' }));
    a.href = url; a.download = `mihwar-backup${full ? '-full' : ''}-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000); showToast(t('backupSaved'));
  });
  const imp = async (file?: File, input?: HTMLInputElement) => {
    if (!file) return;
    try { const r = await importMerge(JSON.parse(await file.text())); showToast(`${t('importDone')}: +${r.added} / ↻${r.updated}`); } catch { showToast(t('importFail')); }
    if (input) input.value = '';
  };
  const nLabel: Record<string, string> = { granted: t('notifGranted'), denied: t('notifDenied'), default: t('notifDefault'), unsupported: t('notifUnsupported') };
  return (<>
    <BackBar title={t('settings')} />
    <div className="card"><strong>{t('language')}</strong><div className="tabs" style={{ marginTop: 8 }}>
      <button className={'chip' + (lang === 'ar' ? ' on' : '')} onClick={() => set('ar')}>{t('arabic')}</button>
      <button className={'chip' + (lang === 'en' ? ' on' : '')} onClick={() => set('en')}>{t('english')}</button></div></div>
    <div className="card" style={{ marginTop: 12 }}><strong>{t('notifications')}</strong><p className="sub" style={{ margin: '4px 0' }}>{nLabel[np]}</p>
      <p className="sub">{t('notifNote')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        {np === 'default' && <button className="btn" onClick={() => attempt(async () => setNp(await Notification.requestPermission()))}>{t('enableNotif')}</button>}
        {np === 'granted' && <button className="btn ghost" onClick={async () => showToast((await notify('مِحْوَر', t('notifTestOk'))) ? t('notifTestOk') : t('notifTestFail'))}>{t('testNotif')}</button>}</div></div>
    <PushCard /><DriveCard />
    <div className="card" style={{ marginTop: 12 }}><strong>{t('dataSection')}</strong><p className="sub" style={{ margin: '4px 0' }}>{t('exportNote')}</p>
      <p className="sub">{persisted === null ? '' : persisted ? t('storageSafe') : t('storageUnsafe')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className="btn" onClick={() => exp(false)}>{t('exportData')}</button>
        <button className="btn ghost" onClick={() => exp(true)}>{t('exportFull')}</button>
        <label className="btn ghost" style={{ display: 'inline-flex', alignItems: 'center' }}>{t('importData')}<input type="file" accept="application/json,.json" hidden onChange={e => imp(e.target.files?.[0], e.target)} /></label></div></div>
    <div className="card" style={{ marginTop: 12 }}><strong>{t('privacy')}</strong><p className="sub" style={{ marginTop: 4 }}>{t('privacyNote')}</p></div>
  </>);
}
