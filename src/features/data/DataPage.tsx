import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { Download, Upload } from 'lucide-react';
import { repos } from '../../db/repo';
import { exportAll, importMerge } from '../../db/backup';
import { useT } from '../../i18n/i18n';
import { useUI } from '../../ui/store';
import { BackBar } from '../../ui/Bits';
import type { Key } from '../../i18n/i18n';

const SETS: [Key, { list(o?: any): Promise<any[]>; restore(id: string): any; unarchive(id: string): any; purge(id: string): Promise<void> }][] = [
  ['task', repos.tasks], ['goal', repos.goals], ['habit', repos.habits], ['project', repos.projects], ['note', repos.notes], ['library', repos.library], ['skill', repos.skills], ['path', repos.paths]] as any;

export function DataPage() {
  const t = useT(); const { showToast } = useUI(); const file = useRef<HTMLInputElement>(null); const [tab, setTab] = useState<'trash' | 'archive'>('trash');
  const rows = useLiveQuery(async () => {
    const out: { label: Key; repo: (typeof SETS)[number][1]; r: any }[] = [];
    for (const [label, repo] of SETS) for (const r of await repo.list(tab === 'trash' ? { deleted: true } : { archived: true })) out.push({ label, repo, r });
    return out;
  }, [tab]) ?? [];

  async function doExport() {
    try {
      const blob = new Blob([JSON.stringify(await exportAll())], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `mihwar-backup-${format(new Date(), 'yyyy-MM-dd')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch { showToast(t('storageError')); }
  }
  async function doImport(f?: File) {
    if (!f) return;
    try { const s = await importMerge(JSON.parse(await f.text())); showToast(`${t('importDone')}: +${s.added} / ~${s.updated}`); } catch { showToast(t('importFail')); }
    if (file.current) file.current.value = '';
  }
  return (
    <>
      <BackBar title={t('dataMgmt')} />
      <p className="sub">{t('backupHint')}</p>
      <div className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <button className="btn" onClick={doExport}><Download size={16} /> {t('exportB')}</button>
        <button className="btn ghost" onClick={() => file.current?.click()}><Upload size={16} /> {t('importB')}</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => doImport(e.target.files?.[0])} />
      </div>
      <div className="tabs" style={{ marginTop: 24 }}>
        <button className={'chip' + (tab === 'trash' ? ' on' : '')} onClick={() => setTab('trash')}>{t('trash')}</button>
        <button className={'chip' + (tab === 'archive' ? ' on' : '')} onClick={() => setTab('archive')}>{t('archiveTab')}</button></div>
      {rows.length === 0 && <p className="sub">{t('nothingHere')}</p>}
      <div className="list">
        {rows.map(({ label, repo, r }) => (
          <div key={r.id} className="card row"><div className="t"><strong>{r.title}</strong><small>{t(label)}</small></div>
            <button className="chip" onClick={() => tab === 'trash' ? repo.restore(r.id) : repo.unarchive(r.id)}>{t(tab === 'trash' ? 'restore' : 'unarchive')}</button>
            {tab === 'trash' && <button className="chip danger" onClick={() => { if (window.confirm(t('confirmForever'))) repo.purge(r.id); }}>{t('deleteForever')}</button>}
          </div>))}
      </div>
    </>
  );
}
