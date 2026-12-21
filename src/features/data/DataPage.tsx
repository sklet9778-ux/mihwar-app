import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { Download, Upload } from 'lucide-react';
import { exportAll, importMerge } from '../../db/backup';
import { useT } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Loading } from '../../ui/Bits';
import { TRASH_TYPES, trashTitle } from '../trash/TrashPage';

export function DataPage() {
  const t = useT(); const { showToast } = useUI(); const file = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'trash' | 'archive'>('trash');
  const rows = useLiveQuery(async () => {
    const out: { label: (typeof TRASH_TYPES)[number]['label']; repo: any; r: any }[] = [];
    for (const { label, repo } of TRASH_TYPES)
      for (const r of await repo.list(tab === 'trash' ? { deleted: true } : { archived: true })) out.push({ label, repo, r });
    return out;
  }, [tab]);

  // Full backup: includes attached PDF files (see backupHint text).
  const doExport = () => attempt(async () => {
    const blob = new Blob([JSON.stringify(await exportAll(true))], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = `mihwar-backup-full-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast(t('backupSaved'));
  });
  async function doImport(f?: File) {
    if (!f) return;
    try { const s = await importMerge(JSON.parse(await f.text())); showToast(`${t('importDone')}: +${s.added} / ~${s.updated}`); }
    catch { showToast(t('importFail')); }
    if (file.current) file.current.value = '';
  }
  // Restoring always returns the item to the active state (clears deleted + archived).
  const restore = (repo: any, id: string) => attempt(async () => {
    await repo.restore(id); await repo.unarchive(id); showToast(t('restored'));
  });
  const purge = (repo: any, id: string) => {
    if (window.confirm(t('confirmForever')))
      attempt(async () => { await repo.purge(id); showToast(t('purged')); });
  };
  return (
    <>
      <BackBar title={t('dataMgmt')} />
      <p className="sub">{t('backupHint')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className="btn" onClick={doExport}><Download size={16} /> {t('exportB')}</button>
        <button className="btn ghost" onClick={() => file.current?.click()}><Upload size={16} /> {t('importB')}</button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t('importB')} onChange={e => doImport(e.target.files?.[0])} />
      </div>
      <div className="tabs" style={{ marginTop: 24 }}>
        <button className={'chip' + (tab === 'trash' ? ' on' : '')} onClick={() => setTab('trash')}>{t('trash')}</button>
        <button className={'chip' + (tab === 'archive' ? ' on' : '')} onClick={() => setTab('archive')}>{t('archiveTab')}</button></div>
      {rows === undefined ? <Loading /> : rows.length === 0 && <p className="sub">{t('nothingHere')}</p>}
      <div className="list">
        {(rows ?? []).map(({ label, repo, r }) => (
          <div key={label + r.id} className="card row"><div className="t"><strong>{trashTitle(r)}</strong><small>{t(label)}</small></div>
            <button className="chip" onClick={() => restore(repo, r.id)}>{t(tab === 'trash' ? 'restore' : 'unarchive')}</button>
            {tab === 'trash' && <button className="chip danger" onClick={() => purge(repo, r.id)}>{t('deleteForever')}</button>}
          </div>))}
      </div>
    </>
  );
}
