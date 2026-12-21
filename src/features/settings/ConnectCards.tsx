import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { disablePush, enablePush, getCfg } from '../../push/push';
import { getConflicts, getDrive, saveDrive, setConflicts, syncNow } from '../../sync/drive';
import { resolveConflict } from '../../sync/merge';

export function PushCard() {
  const t = useT(); const { showToast } = useUI(); const cfg = useLiveQuery(async () => (await getCfg()) ?? null, []); const [url, setUrl] = useState(''); const [busy, setBusy] = useState(false); const [keyState, setKeyState] = useState<'ok' | 'mismatch' | ''>('');
  useEffect(() => { if (cfg?.url) setUrl(cfg.url); }, [cfg?.url]);
  const on = !!cfg?.enabled;
  return (
    <div className="card" style={{ marginTop: 12 }}><strong>{t('pushServer')}</strong><p className="sub" style={{ margin: '4px 0' }}>{on ? t('pushOn') : t('pushOff')}</p><p className="sub">{t('pushHint')}</p>
      <p className="sub">{t('pushKeyWarn')}</p>
      {keyState === 'mismatch' && <p className="err" role="alert" style={{ margin: '0 0 8px' }}>{t('pushKeyMismatch')}</p>}
      {keyState === 'ok' && <p className="sub" role="status">{t('pushKeyOk')}</p>}
      <label className="field"><span>{t('pushUrl')}</span>
        <input className="input" placeholder="https://mihwar-push.xxx.workers.dev" value={url} onChange={e => { setUrl(e.target.value); setKeyState(''); }} dir="ltr" /></label>
      <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
        <button className="btn" disabled={busy || !url.trim()} onClick={async () => { setBusy(true); try { const r = await enablePush(url); setKeyState(r.keyChecked ? 'ok' : ''); showToast(t('pushOn')); } catch (e) { if ((e as Error).message === 'key-mismatch') { setKeyState('mismatch'); showToast(t('pushKeyMismatch')); } else showToast(t('pushFail') + ': ' + (e as Error).message); } setBusy(false); }}>{t('pushEnable')}</button>
        {on && <button className="btn ghost" onClick={() => attempt(async () => { await disablePush(); setKeyState(''); showToast(t('pushOff')); })}>{t('pushDisable')}</button>}</div></div>
  );
}
export function DriveCard() {
  const t = useT(); const { showToast } = useUI(); const cfg = useLiveQuery(async () => (await getDrive()) ?? null, []); const conflicts = useLiveQuery(() => getConflicts(), []) ?? [];
  const [id, setId] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (cfg?.clientId) setId(cfg.clientId); }, [cfg?.clientId]);
  const title = (x: any) => x?.title ?? x?.name ?? x?.text ?? x?.id;
  const sideLabel = (x: any, deletedKey: 'deletedHere' | 'deletedOther') => x == null ? t(deletedKey) : title(x);
  const resolve = (c: any, keep: 'local' | 'remote') => attempt(async () => {
    const r = await resolveConflict(c, keep);
    if (r.stale && r.conflict) {
      await setConflicts(conflicts.map(x => (x.id === c.id && x.table === c.table) ? r.conflict! : x));
      showToast(t('conflictStale'));
    } else {
      await setConflicts(conflicts.filter(x => !(x.id === c.id && x.table === c.table)));
    }
  });
  return (
    <div className="card" style={{ marginTop: 12 }}><strong>{t('driveTitle')}</strong><p className="sub" style={{ margin: '4px 0' }}>{t('driveHint')}</p>
      <label className="field"><span>Google OAuth Client ID</span><input className="input" placeholder="Google OAuth Client ID" value={id} onChange={e => setId(e.target.value)} dir="ltr" /></label>
      <p className="sub" style={{ margin: '8px 0 0' }}>{t('driveLast')}: {cfg?.lastSyncAt ? format(cfg.lastSyncAt, 'yyyy-MM-dd HH:mm') : t('driveNever')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8 }}>
        <button className="btn" disabled={busy || !id.trim()} onClick={async () => { setBusy(true); try { await saveDrive({ ...(cfg ?? {}), clientId: id.trim() }); const r = await syncNow(); showToast(`${t('driveDone')}: +${r.added} ↻${r.updated} ✕${r.deleted}`); } catch (e) { showToast(t('driveFail') + ': ' + (e as Error).message); } setBusy(false); }}>{t('driveSync')}</button></div>
      {conflicts.length > 0 && <><h3 style={{ margin: '16px 0 8px' }}>{t('conflicts')}</h3>
        {conflicts.map(c => (<div key={c.table + c.id} className="card" style={{ marginBottom: 8 }}><strong>{title(c.local) ?? title(c.remote)}</strong><small style={{ display: 'block', color: 'var(--text2)' }}>{c.table}</small>
          <div className="actions" style={{ justifyContent: 'flex-start', marginTop: 8, flexWrap: 'wrap' }}>
            <button className="btn ghost" onClick={() => resolve(c, 'local')}>{t('keepLocal')}: {sideLabel(c.local, 'deletedHere')}</button>
            <button className="btn ghost" onClick={() => resolve(c, 'remote')}>{t('keepRemote')}: {sideLabel(c.remote, 'deletedOther')}</button></div></div>))}</>}
    </div>
  );
}
