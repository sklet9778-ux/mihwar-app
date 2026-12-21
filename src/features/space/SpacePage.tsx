import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { PenLine, Trash2, Archive } from 'lucide-react';
import { format } from 'date-fns';
import { repos } from '../../db/repo';
import { useT, type Key } from '../../i18n/i18n';
import { attempt, useUI } from '../../ui/store';
import { BackBar, Empty, Loading, useNewParam } from '../../ui/Bits';
import { FormSheet } from '../../ui/FormSheet';
import type { Note } from '../../db/schema';

const KINDS: Note['kind'][] = ['journal', 'note', 'idea', 'writing', 'list'];
const KEY: Record<Note['kind'], Key> = { journal: 'journal', note: 'noteK', idea: 'idea', writing: 'writing', list: 'list' };

export function SpacePage() {
  const t = useT(); const { showToast } = useUI(); const [open, setOpen] = useNewParam();
  const [edit, setEdit] = useState<Note | null>(null); const [kind, setKind] = useState<Note['kind'] | 'all'>('all'); const [q, setQ] = useState('');
  const all = useLiveQuery(() => repos.notes.list(), []);
  const list = (all ?? []).filter(n => (kind === 'all' || n.kind === kind) && (!q.trim() || (n.title + ' ' + n.body).toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const form = (n?: Note) => (
    <FormSheet title={n ? t('editNote') : t('newNote')} onClose={() => { setOpen(false); setEdit(null); }}
      fields={[{ key: 'kind', label: t('kind'), type: 'select', options: KINDS.map(k => ({ v: k, l: t(KEY[k]) })) }, { key: 'title', label: t('title'), type: 'text', required: true },
        { key: 'body', label: t('body'), type: 'textarea' }, { key: 'date', label: t('date'), type: 'date' }, { key: 'sectionId', label: t('section'), type: 'section' }, { key: 'tagIds', label: t('tags'), type: 'tags' }]}
      initial={{ kind: n?.kind ?? (kind === 'all' ? 'note' : kind), title: n?.title ?? '', body: n?.body ?? '', date: n?.date ?? format(new Date(), 'yyyy-MM-dd'), sectionId: n?.sectionId ?? '', tagIds: n?.tagIds ?? [] }}
      onSave={async v => { const d = { kind: v.kind, title: v.title.trim(), body: v.body ?? '', date: v.date || undefined, sectionId: v.sectionId || null, tagIds: v.tagIds ?? [] };
        if (n) await repos.notes.update(n.id, d); else await repos.notes.create(d); }} />);
  return (<>
    <BackBar title={t('space')} />
    <input className="input" aria-label={t('search2')} placeholder={t('search2')} value={q} onChange={e => setQ(e.target.value)} />
    <div className="tabs" style={{ marginTop: 12, flexWrap: 'wrap' }}>
      <button className={'chip' + (kind === 'all' ? ' on' : '')} onClick={() => setKind('all')}>{t('all')}</button>
      {KINDS.map(k => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{t(KEY[k])}</button>)}</div>
    {all === undefined ? <Loading /> : list.length === 0 ? <Empty icon={<PenLine size={40} strokeWidth={1.5} />} title={t('noNotes')} hint={t('noNotesHint')} action={t('newNote')} onAction={() => setOpen(true)} /> : (<>
      <div className="list">{list.map(n => (<div key={n.id} className="card row"><button className="t" onClick={() => setEdit(n)}><strong>{n.title}</strong>
        <small>{t(KEY[n.kind])}{n.date ? ' · ' + n.date : ''}{n.body ? ' · ' + n.body.slice(0, 40) : ''}</small></button>
        <button className="check" aria-label={t('archive')} onClick={() => attempt(async () => { await repos.notes.archive(n.id); showToast(t('archived'), () => attempt(() => repos.notes.unarchive(n.id))); })}><Archive size={18} /></button>
        <button className="check" aria-label={t('delete')} onClick={() => attempt(async () => { await repos.notes.remove(n.id); showToast(t('itemDeleted'), () => attempt(() => repos.notes.restore(n.id))); })}><Trash2 size={18} /></button></div>))}</div>
      <button className="btn ghost" style={{ marginTop: 12 }} onClick={() => setOpen(true)}>{t('newNote')}</button></>)}
    {open && form()}{edit && form(edit)}
  </>);
}
