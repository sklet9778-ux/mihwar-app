import { create } from 'zustand';
import { repos } from '../../db/repo';

/**
 * Forgotten-timer cap: a session can never record more than 12h. Elapsed time
 * is clamped at the cap, and a persisted timer found running past the cap
 * (app closed / phone off) is restored paused at exactly 12h so the user can
 * finish or discard it instead of silently logging days of "focus".
 */
export const MAX_SESSION_SEC = 12 * 60 * 60;
const MAX_MS = MAX_SESSION_SEC * 1000;

export function cappedElapsedSec(accMs: number, resumedAt: number | null, paused: boolean, nowMs = Date.now()): number {
  const live = paused || !resumedAt ? 0 : Math.max(0, nowMs - resumedAt); // clock skew never goes negative
  const total = Math.max(0, Number.isFinite(accMs) ? accMs : 0) + live;
  return Math.min(MAX_SESSION_SEC, Math.floor(total / 1000));
}

interface Opts { targetSec: number | null; kind: 'focus' | 'custom'; activity: string; taskId: string | null }
interface T extends Opts {
  running: boolean; paused: boolean; startedAt: number | null; accMs: number; resumedAt: number | null;
  start: (o: Opts) => void; pause: () => void; resume: () => void; elapsedSec: () => number; finish: () => Promise<number>;
}
const KEY = 'mihwar.timer';
const load = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v?.running) return null;
    // Restore capped: past-cap timers come back paused at the cap.
    if (cappedElapsedSec(v.accMs ?? 0, v.resumedAt ?? null, !!v.paused) >= MAX_SESSION_SEC)
      return { ...v, paused: true, accMs: MAX_MS, resumedAt: null };
    return { ...v, accMs: Math.min(MAX_MS, Math.max(0, v.accMs ?? 0)) };
  } catch { return null; }
};
const persist = (s: any) => { try { if (s.running) localStorage.setItem(KEY, JSON.stringify({ running: s.running, paused: s.paused, startedAt: s.startedAt, accMs: s.accMs, resumedAt: s.resumedAt, targetSec: s.targetSec, kind: s.kind, activity: s.activity, taskId: s.taskId })); else localStorage.removeItem(KEY); } catch { /* ignore */ } };
const idle = { running: false, paused: false, startedAt: null, accMs: 0, resumedAt: null, targetSec: null, kind: 'focus' as const, activity: '', taskId: null };
export const useTimer = create<T>((set0, get) => {
  const set: typeof set0 = (p: any) => { set0(p); persist(get()); };
  return {
  ...idle, ...(load() ?? {}),
  start: o => set({ ...o, running: true, paused: false, startedAt: Date.now(), accMs: 0, resumedAt: Date.now() }),
  pause: () => { const s = get(); if (s.running && !s.paused) set({ paused: true, accMs: cappedElapsedSec(s.accMs, s.resumedAt, false) * 1000, resumedAt: null }); },
  resume: () => { const s = get(); if (s.paused && cappedElapsedSec(s.accMs, null, true) < MAX_SESSION_SEC) set({ paused: false, resumedAt: Date.now() }); },
  elapsedSec: () => { const s = get(); return cappedElapsedSec(s.accMs, s.resumedAt, s.paused); },
  finish: async () => {
    const s = get(); if (!s.running) return 0; // double-finish guard
    const sec = s.elapsedSec(); // already capped at MAX_SESSION_SEC
    set({ ...idle });
    if (sec >= 5) await repos.timeSessions.create({ kind: s.kind, startedAt: s.startedAt ?? Date.now(), seconds: sec, taskId: s.taskId, activity: s.activity || undefined });
    return sec;
  },
}; });
