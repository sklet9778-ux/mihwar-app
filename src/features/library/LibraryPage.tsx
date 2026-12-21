import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookMarked, ExternalLink, Trash2, Archive } from 'lucide-react';
import { db } from '../../db/db';
import { repos } from '../../db/repo';
import { useT, type Key } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { Empty, Loading, useNewParam } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import type { LibraryItem } from '../../db/schema';

const KINDS: LibraryItem['kind'][] = ['book', 'pdf', 'article', 'link', 'lecture', 'course', 'resource'];
const ST: LibraryItem['status'][] = ['new', 'inProgress', 'done'];
const STK: Record<LibraryItem['status'], Key> = { new: 'statusNew', inProgress: 'inProgress', done: 'finished' };

export function LibraryPage() {
  const t = useT(); const { showToast } = useUI(); const [open, setOpen] = useNewParam();
  const [edit, setEdit] = useState<LibraryItem | null>(null); const [kind, setKind] = useState<string>('all'); const [st, setSt] = useState<string>('all'); const [q, setQ] = useState('');
  const all = useLiveQuery(() => repos.library.list(), []);
  const list = (all ?? []).filter(x => (kind === 'all' || x.kind === kind) && (st === 'all' || x.status === st) && (!q.trim() || (x.title + ' ' + (x.description ?? '')).toLowerCase().includes(q.trim().toLowerCase())));
  const openIt = (x: LibraryItem) => attempt(async () => {
    if (x.attachmentId) { const a = await db.table('attachments').get(x.attachmentId); if (a) { window.open(URL.createObjectURL(a.blob), '_blank'); return; } }
    if (x.url) { window.open(x.url, '_blank', 'noopener'); return; }
    throw new Error('nothing to open');
  });
  const form = (x?: LibraryItem) => (
    <FormSheet title={x ? t('editSource') : t('newSource')} onClose={() => { setOpen(false); setEdit(null); }}
      fields={[{ key: 'kind', label: t('kind'), type: 'select', options: KINDS.map(k => ({ v: k, l: t(k as Key) })) }, { key: 'title', label: t('title'), type: 'text', required: true },
        { key: 'description', label: t('description'), type: 'textarea' }, { key: 'url', label: t('url'), type: 'text' }, { key: 'file', label: t('file') + ' (PDF)', type: 'file' },
        { key: 'status', label: t('status'), type: 'select', options: ST.map(s => ({ v: s, l: t(STK[s]) })) }, { key: 'tagIds', label: t('tags'), type: 'tags' }]}
      initial={{ kind: x?.kind ?? 'book', title: x?.title ?? '', description: x?.description ?? '', url: x?.url ?? '', status: x?.status ?? 'new', tagIds: x?.tagIds ?? [] }}
      onSave={async v => {
        let attachmentId = x?.attachmentId ?? null;
        if (v.file) { const f = v.file as File; if (f.size > 25e6) showToast(t('fileTooBig')); attachmentId = crypto.randomUUID(); await db.table('attachments').add({ id: attachmentId, name: f.name, mime: f.type, size: f.size, blob: f }); }
        const d = { kind: v.kind, title: v.title.trim(), description: v.description || undefined, url: v.url || undefined, status: v.status, tagIds: v.tagIds ?? [], attachmentId };
        if (x) await repos.library.update(x.id, d); else await repos.library.create(d);
      }} />);
  return (<>
    <h1>{t('library')}</h1>
    <input className="input" aria-label={t('search2')} placeholder={t('search2')} value={q} onChange={e => setQ(e.target.value)} />
    <div className="tabs" style={{ marginTop: 12, flexWrap: 'wrap' }}>
      <button className={'chip' + (kind === 'all' ? ' on' : '')} onClick={() => setKind('all')}>{t('all')}</button>
      {KINDS.map(k => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{t(k as Key)}</button>)}</div>
    <div className="tabs" style={{ flexWrap: 'wrap' }}>
      <button className={'chip' + (st === 'all' ? ' on' : '')} onClick={() => setSt('all')}>{t('all')}</button>
      {ST.map(s => <button key={s} className={'chip' + (st === s ? ' on' : '')} onClick={() => setSt(s)}>{t(STK[s])}</button>)}</div>
    {all === undefined ? <Loading /> : list.length === 0 ? <Empty icon={<BookMarked size={40} strokeWidth={1.5} />} title={t('noSources')} hint={t('noSourcesHint')} action={t('newSource')} onAction={() => setOpen(true)} /> : (<>
      <div className="list">{list.map(x => (<div key={x.id} className="card row">
        <button className="t" onClick={() => setEdit(x)}><strong>{x.title}</strong><small>{t(x.kind as Key)} · {t(STK[x.status])}</small></button>
        {(x.url || x.attachmentId) && <button className="check" aria-label={t('open')} onClick={() => openIt(x)}><ExternalLink size={18} /></button>}
        <button className="check" aria-label={t('archive')} onClick={() => attempt(async () => { await repos.library.archive(x.id); showToast(t('archived'), () => attempt(() => repos.library.unarchive(x.id))); })}><Archive size={18} /></button>
        <button className="check" aria-label={t('delete')} onClick={() => attempt(async () => { await repos.library.remove(x.id); showToast(t('itemDeleted'), () => attempt(() => repos.library.restore(x.id))); })}><Trash2 size={18} /></button></div>))}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{t('newSource')}</button></>)}
    {open && form()}{edit && form(edit)}
  </>);
}
