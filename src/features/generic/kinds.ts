import { FolderKanban, NotebookPen, BookMarked, Sprout, GraduationCap, type LucideIcon } from 'lucide-react';
import { repos } from '../../db/repo';
import type { Key } from '../../i18n/i18n';

export interface Field { key: string; label: Key; type: 'text' | 'textarea' | 'date' | 'select' | 'url' | 'number'; options?: { v: string; l: Key }[]; required?: boolean }
export interface Kind {
  id: string; refType: string; base: string; title: Key; single: Key; icon: LucideIcon; repo: any;
  fields: Field[]; defaults: Record<string, unknown>; search: string[]; filter?: string;
  milestones?: boolean; progress?: boolean; training?: boolean; sub?: (r: any, t: (k: Key) => string) => string;
}
const o = (...a: [string, Key][]) => a.map(([v, l]) => ({ v, l }));

export const KINDS: Record<string, Kind> = {
  projects: {
    id: 'projects', refType: 'project', base: '/projects', title: 'projects', single: 'project', icon: FolderKanban, repo: repos.projects,
    fields: [
      { key: 'title', label: 'title', type: 'text', required: true }, { key: 'description', label: 'description', type: 'textarea' },
      { key: 'status', label: 'status', type: 'select', options: o(['active', 'active'], ['paused', 'paused'], ['done', 'completed']) },
      { key: 'startDate', label: 'startDate', type: 'date' }, { key: 'endDate', label: 'endDate', type: 'date' }],
    defaults: { status: 'active' }, search: ['title', 'description'], filter: 'status', milestones: true, progress: true,
  },
  notes: {
    id: 'notes', refType: 'note', base: '/notes', title: 'notes', single: 'note', icon: NotebookPen, repo: repos.notes,
    fields: [
      { key: 'kind', label: 'kindL', type: 'select', options: o(['note', 'note'], ['journal', 'journal'], ['idea', 'idea'], ['writing', 'writing'], ['list', 'list']) },
      { key: 'title', label: 'title', type: 'text', required: true }, { key: 'body', label: 'body', type: 'textarea' }, { key: 'date', label: 'date', type: 'date' }],
    defaults: { kind: 'note', body: '', tagIds: [] }, search: ['title', 'body'], filter: 'kind',
  },
  library: {
    id: 'library', refType: 'library', base: '/library', title: 'library', single: 'resource', icon: BookMarked, repo: repos.library,
    fields: [
      { key: 'kind', label: 'kindL', type: 'select', options: o(['book', 'book'], ['pdf', 'pdf'], ['article', 'article'], ['link', 'link'], ['lecture', 'lecture'], ['course', 'course'], ['resource', 'resource']) },
      { key: 'title', label: 'title', type: 'text', required: true }, { key: 'description', label: 'description', type: 'textarea' }, { key: 'url', label: 'url', type: 'url' },
      { key: 'status', label: 'status', type: 'select', options: o(['new', 'statusNew'], ['inProgress', 'inProgress'], ['done', 'done']) }],
    defaults: { kind: 'book', status: 'new', tagIds: [] }, search: ['title', 'description', 'url'], filter: 'status',
  },
  skills: {
    id: 'skills', refType: 'skill', base: '/skills', title: 'skills', single: 'skill', icon: Sprout, repo: repos.skills,
    fields: [{ key: 'title', label: 'title', type: 'text', required: true }, { key: 'level', label: 'level', type: 'number' }, { key: 'targetLevel', label: 'targetLevel', type: 'number' }],
    defaults: { level: 0, targetLevel: 10, trainingSeconds: 0 }, search: ['title'], training: true,
    sub: r => `${r.level ?? 0}/${r.targetLevel ?? 10} · ${((r.trainingSeconds ?? 0) / 3600).toFixed(1)}h`,
  },
  paths: {
    id: 'paths', refType: 'path', base: '/learning', title: 'learning', single: 'path', icon: GraduationCap, repo: repos.paths,
    fields: [{ key: 'title', label: 'title', type: 'text', required: true }, { key: 'description', label: 'description', type: 'textarea' }],
    defaults: {}, search: ['title', 'description'],
  },
};
export const optLabel = (k: Kind, key: string, v: unknown, t: (k: Key) => string) =>
  { const op = k.fields.find(f => f.key === key)?.options?.find(x => x.v === v); return op ? t(op.l) : ''; };
export function defaultSub(k: Kind, r: any, t: (k: Key) => string) {
  if (k.sub) return k.sub(r, t);
  const parts = k.fields.filter(f => f.type === 'select').map(f => optLabel(k, f.key, r[f.key], t));
  k.fields.filter(f => f.type === 'date' && r[f.key]).forEach(f => parts.push(r[f.key]));
  return parts.filter(Boolean).join(' · ');
}
