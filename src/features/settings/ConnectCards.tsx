import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { disablePush, enablePush, getCfg } from '../../push/push';
import { getConflicts, getDrive, saveDrive, setConflicts, syncNow } from '../../sync/drive';
import { resolveConflict } from '../../sync/merge';

export function PushCard() {
  const t = useT(); const { showToast } = useUI(); const cfg = useLiveQuery(async () => (await getCfg()) ?? null, []); const [url, setUrl] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (cfg?.url) setUrl(cfg.url); }, [cfg?.url]);
  const on = !!cfg?.enabled;
  return (
    <div className="card" style={{ marginTop: 12 }}><strong>{t('pushServer')}</strong><p className="sub" style={{ margin: '4px 0' }}>{on ? t('pushOn') : t('pushOff')}</p><p className="sub">{t('pushHint')}</p>
      <input className="input" placeholder="https://mihwar-push.xxx.workers.dev" value={url} onChange={e => setUrl(e.target.value)} dir="ltr" />
      <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
        <button className="btn" disabled={busy || !url.trim()} onClick={async () => { setBusy(true); try { await enablePush(url); showToast(t('pushOn')); } catch (e) { showToast(t('pushFail') + ': ' + (e as Error).message); } setBusy(false); }}>{t('pushEnable')}</button>
        {on && <button className="btn ghost" onClick={async () => { await disablePush(); showToast(t('pushOff')); }}>{t('pushDisable')}</button>}</div></div>
  );
}
export function DriveCard() {
  const t = useT(); const { showToast } = useUI(); const cfg = useLiveQuery(async () => (await getDrive()) ?? null, []); const conflicts = useLiveQuery(() => getConflicts(), []) ?? [];
  const [id, setId] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (cfg?.clientId) setId(cfg.clientId); }, [cfg?.clientId]);
  const title = (x: any) => x?.title ?? x?.name ?? x?.text ?? x?.id;
  return (
    <div className="card" style={{ marginTop: 12 }}><strong>{t('driveTitle')}</strong><p className="sub" style={{ margin: '4px 0' }}>{t('driveHint')}</p>
      <input className="input" placeholder="Google OAuth Client ID" value={id} onChange={e => setId(e.target.value)} dir="ltr" />
      <p className="sub" style={{ margin: '8px 0 0' }}>{t('driveLast')}: {cfg?.lastSyncAt ? format(cfg.lastSyncAt, 'yyyy-MM-dd HH:mm') : t('driveNever')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
        <button className="btn" disabled={busy || !id.trim()} onClick={async () => { setBusy(true); try { await saveDrive({ ...(cfg ?? {}), clientId: id.trim() }); const r = await syncNow(); showToast(`${t('driveDone')}: +${r.added} ↻${r.updated} ✕${r.deleted}`); } catch (e) { showToast(t('driveFail') + ': ' + (e as Error).message); } setBusy(false); }}>{t('driveSync')}</button></div>
      {conflicts.length > 0 && <><h3 style={{ margin: '16px 0 8px' }}>{t('conflicts')}</h3>
        {conflicts.map(c => (<div key={c.table + c.id} className="card" style={{ marginBottom: 8 }}><strong>{title(c.local)}</strong><small style={{ display: 'block', color: 'var(--text2)' }}>{c.table}</small>
          <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8, flexWrap: 'wrap' }}>
            <button className="btn ghost" onClick={async () => { await resolveConflict(c, 'local'); await setConflicts(conflicts.filter(x => x !== c && !(x.id === c.id && x.table === c.table))); }}>{t('keepLocal')}: {title(c.local)}</button>
            <button className="btn ghost" onClick={async () => { await resolveConflict(c, 'remote'); await setConflicts(conflicts.filter(x => !(x.id === c.id && x.table === c.table))); }}>{t('keepRemote')}: {title(c.remote)}</button></div></div>))}</>}
    </div>
  );
}
