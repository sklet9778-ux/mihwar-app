import { create } from 'zustand';
import { repos } from '../../db/repo';

interface Opts { targetSec: number | null; kind: 'focus' | 'custom'; activity: string; taskId: string | null }
interface T extends Opts {
  running: boolean; paused: boolean; startedAt: number | null; accMs: number; resumedAt: number | null;
  start: (o: Opts) => void; pause: () => void; resume: () => void; elapsedSec: () => number; finish: () => Promise<number>;
}
const KEY = 'mihwar.timer';
const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.running ? v : null; } catch { return null; } };
const persist = (s: any) => { try { if (s.running) localStorage.setItem(KEY, JSON.stringify({ running: s.running, paused: s.paused, startedAt: s.startedAt, accMs: s.accMs, resumedAt: s.resumedAt, targetSec: s.targetSec, kind: s.kind, activity: s.activity, taskId: s.taskId })); else localStorage.removeItem(KEY); } catch { /* ignore */ } };
const idle = { running: false, paused: false, startedAt: null, accMs: 0, resumedAt: null, targetSec: null, kind: 'focus' as const, activity: '', taskId: null };
export const useTimer = create<T>((set0, get) => {
  const set: typeof set0 = (p: any) => { set0(p); persist(get()); };
  return {
  ...idle, ...(load() ?? {}),
  start: o => set({ ...o, running: true, paused: false, startedAt: Date.now(), accMs: 0, resumedAt: Date.now() }),
  pause: () => { const s = get(); if (s.running && !s.paused) set({ paused: true, accMs: s.accMs + Date.now() - (s.resumedAt ?? Date.now()), resumedAt: null }); },
  resume: () => { if (get().paused) set({ paused: false, resumedAt: Date.now() }); },
  elapsedSec: () => { const s = get(); return Math.floor((s.accMs + (s.paused || !s.resumedAt ? 0 : Date.now() - s.resumedAt)) / 1000); },
  finish: async () => {
    const s = get(); const sec = s.elapsedSec();
    set({ ...idle });
    if (sec >= 5) await repos.timeSessions.create({ kind: s.kind, startedAt: s.startedAt ?? Date.now(), seconds: sec, taskId: s.taskId, activity: s.activity || undefined });
    return sec;
  },
}; });
