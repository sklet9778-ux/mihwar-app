/**
 * Shape validation / sanitizing for records arriving from outside this device
 * (backup files, Drive snapshots). Backup import is strict (unknown fields are
 * stripped); sync merge is lenient (unknown fields kept, so a newer app version
 * on another device doesn't lose data), but known fields are type-checked in
 * both cases and far-future timestamps are never trusted.
 */

/** Timestamps further than this into the future are treated as clock skew / planted. */
export const MAX_FUTURE_MS = 60 * 60 * 1000; // 1h of legitimate clock skew
export const isFarFuture = (ts: unknown, now = Date.now()): boolean =>
  typeof ts === 'number' && Number.isFinite(ts) && ts > now + MAX_FUTURE_MS;
/** Clamp a far-future timestamp to now so a skewed clock can't win merges forever. */
export const clampTs = (ts: number, now = Date.now()): number =>
  isFarFuture(ts, now) ? now : ts;

/** Settings keys that must never leave / enter a device via backup or sync. */
export const SECRET_SETTING_KEYS = new Set(['drive', 'push', 'conflicts']);
export const isSyncableSetting = (key: unknown): key is string =>
  typeof key === 'string' && key.length > 0 && key.length <= 100 &&
  !SECRET_SETTING_KEYS.has(key) && !/device|token|secret|auth|password|credential/i.test(key);

type Spec = Record<string, string>; // field -> type, '?' prefix = optional/nullable
const BASE: Spec = { id: 'string', createdAt: 'number', updatedAt: 'number', deletedAt: '?number', archivedAt: '?number' };
const S = (o: Spec): Spec => ({ ...BASE, ...o });

export const ENTITY_SPECS: Record<string, Spec> = {
  sections: S({ name: 'string', description: '?string', parentId: '?string', order: 'number', hidden: '?boolean', icon: '?string' }),
  tags: S({ name: 'string' }),
  tasks: S({ title: 'string', description: '?string', startDate: '?date', dueDate: '?date', priority: 'enum:low,medium,high', status: 'enum:todo,doing,done', parentTaskId: '?string', sectionId: '?string', tagIds: 'string[]', rrule: '?string', completedAt: '?number', order: 'number', recurrenceOf: '?string' }),
  goals: S({ title: 'string', description: '?string', period: 'enum:year,month,week,custom', dueDate: '?date', manualProgress: '?number', sectionId: '?string', tagIds: 'string[]' }),
  milestones: S({ goalId: 'string', title: 'string', done: 'boolean', order: 'number' }),
  achievements: S({ goalId: 'string', text: 'string', date: 'date' }),
  habits: S({ title: 'string', days: 'number[]', time: '?string', durationMin: '?number', sectionId: '?string', tagIds: 'string[]', category: '?enum:habit,worship', group: '?string', seedKey: '?string', order: '?number' }),
  habitLogs: S({ habitId: 'string', date: 'date' }),
  timeSessions: S({ kind: 'enum:focus,custom', startedAt: 'number', seconds: 'number', taskId: '?string', activity: '?string' }),
  paths: S({ title: 'string', description: '?string', sectionId: '?string' }),
  courses: S({ pathId: 'string', title: 'string', order: 'number' }),
  lessons: S({ courseId: 'string', title: 'string', notes: '?string', done: 'boolean', order: 'number', reviewAt: '?date' }),
  skills: S({ title: 'string', level: 'number', targetLevel: 'number', trainingSeconds: 'number' }),
  projects: S({ title: 'string', description: '?string', status: 'enum:active,paused,done', startDate: '?date', endDate: '?date', sectionId: '?string' }),
  notes: S({ kind: 'enum:journal,note,idea,writing,list', title: 'string', body: 'string', date: '?date', tagIds: 'string[]', sectionId: '?string' }),
  library: S({ kind: 'enum:book,pdf,article,link,lecture,course,resource', title: 'string', description: '?string', url: '?string', status: 'enum:new,inProgress,done', tagIds: 'string[]', attachmentId: '?string' }),
  reminders: S({ entityType: '?string', entityId: '?string', title: 'string', fireAt: 'number', repeat: '?string', enabled: 'boolean', syncedToServer: 'boolean' }),
  links: S({ fromType: 'string', fromId: 'string', toType: 'string', toId: 'string' }),
  tombstones: { id: 'string', table: 'string', deletedAt: 'number' },
  settings: { key: 'string', value: 'any', updatedAt: 'number' },
  dashboard: { id: 'string', type: 'string', order: 'number', visible: 'boolean', options: '?object', updatedAt: '?number' },
};
export const ENTITY_TABLES = Object.keys(ENTITY_SPECS).filter(t => t !== 'tombstones' && t !== 'settings');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_STR = 1_000_000;

function check(type: string, v: unknown): boolean {
  if (type.startsWith('?')) return v === undefined || v === null || check(type.slice(1), v);
  switch (type) {
    case 'any': return v !== undefined;
    case 'string': return typeof v === 'string' && v.length <= MAX_STR;
    case 'date': return typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v));
    case 'number': return typeof v === 'number' && Number.isFinite(v);
    case 'boolean': return typeof v === 'boolean';
    case 'object': return !!v && typeof v === 'object' && !Array.isArray(v);
    case 'string[]': return Array.isArray(v) && v.length <= 1000 && v.every(x => typeof x === 'string' && x.length <= 500);
    case 'number[]': return Array.isArray(v) && v.length <= 1000 && v.every(x => typeof x === 'number' && Number.isFinite(x));
    default:
      if (type.startsWith('enum:')) return typeof v === 'string' && type.slice(5).split(',').includes(v);
      return false;
  }
}

export interface SanitizeOpts {
  strict?: boolean;           // strip unknown fields (backup import)
  rejectFuture?: boolean;     // reject far-future timestamps (backup) vs clamp (sync)
  now?: number;
}

/**
 * Returns a clean copy of `rec` for `table`, or null if it is invalid and must
 * be skipped. Never mutates the input.
 */
export function sanitizeRecord(table: string, rec: unknown, opts: SanitizeOpts = {}): Record<string, any> | null {
  const spec = ENTITY_SPECS[table];
  if (!spec || !rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
  const now = opts.now ?? Date.now();
  const src = rec as Record<string, unknown>;
  const out: Record<string, any> = opts.strict ? {} : { ...src };
  for (const [field, type] of Object.entries(spec)) {
    let v = src[field];
    // Legacy records may lack fields added later; default instead of dropping data.
    if (v === undefined && !type.startsWith('?')) {
      if (type === 'string[]' || type === 'number[]') v = [];
      else if (field === 'order') v = 0;
      else if (field === 'visible') v = true;
    }
    if (!check(type, v)) return null;
    if (v === undefined) { delete out[field]; continue; }
    out[field] = Array.isArray(v) ? [...v] : v;
  }
  // Primary key sanity (settings are keyed by `key`, everything else by `id`).
  const pk = table === 'settings' ? out.key : out.id;
  if (typeof pk !== 'string' || !pk || pk.length > 200) return null;
  if (table === 'tombstones' && !ENTITY_TABLES.includes(out.table) && out.table !== 'dashboard') return null;
  if (table === 'settings' && !isSyncableSetting(out.key)) return null;
  // Timestamp sanity: negative / far-future values are planted or skewed.
  for (const f of ['createdAt', 'updatedAt', 'deletedAt', 'archivedAt', 'completedAt', 'startedAt']) {
    const v = out[f];
    if (typeof v !== 'number') continue;
    if (v < 0) return null;
    if (isFarFuture(v, now)) {
      if (opts.rejectFuture) return null;
      out[f] = now; // clamp: a skewed clock must not win every future merge
    }
  }
  return out;
}

/** Deterministic JSON (sorted keys) for equality checks and merge tie-breaks. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).sort().filter(k => o[k] !== undefined)
    .map(k => JSON.stringify(k) + ':' + stableStringify(o[k])).join(',') + '}';
}
