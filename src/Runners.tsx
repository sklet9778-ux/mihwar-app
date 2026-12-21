import { useEffect } from 'react';
import { format, subDays } from 'date-fns';
import { db } from './db/db';
import { repos } from './db/repo';
import { useT } from './i18n/i18n';
import { useUI } from './ui/store';
import { notify } from './ui/notify';
import { useTimer } from './features/time/timerStore';
import { syncReminders } from './push/push';
import type { Reminder } from './db/schema';

const readFired = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem('mihwar.fired') || '{}'); } catch { return {}; } };

/** In-page jobs: due reminders, timer completion, habit/lesson/goal reminders, push sync. Active while the app is open. */
export function Runners() {
  const t = useT(); const { showToast } = useUI();
  useEffect(() => {
    const say = (msg: string) => { showToast(msg); notify('مِحْوَر', msg); };
    async function daily() {
      const now = new Date(); const today = format(now, 'yyyy-MM-dd'); const hhmm = format(now, 'HH:mm');
      const f = readFired(); let changed = false;
      // Forget firings older than 60 days so the record stays small.
      const cutoff = format(subDays(now, 60), 'yyyy-MM-dd');
      for (const k of Object.keys(f)) if (f[k] < cutoff) { delete f[k]; changed = true; }
      const fireToday = (key: string, msg: string) => { if (f[key] === today) return; f[key] = today; changed = true; say(msg); };
      // Catch-up: fire once for an overdue item even if its day was missed
      // (app closed that day); keyed by the due date so it never repeats.
      const fireOnce = (key: string, msg: string) => { if (f[key]) return; f[key] = today; changed = true; say(msg); };
      for (const h of await repos.habits.list()) if (h.time && h.days.includes(now.getDay()) && hhmm >= h.time) {
        const done = await db.table('habitLogs').where('[habitId+date]').equals([h.id, today]).filter((l: any) => !l.deletedAt).count();
        if (!done) fireToday('h' + h.id, h.title);
      }
      for (const l of await db.table('lessons').filter((x: any) => !x.deletedAt && !x.done && x.reviewAt && x.reviewAt <= today).toArray())
        fireOnce(`l${l.id}@${l.reviewAt}`, `${t('reviewDate')}: ${l.title}`);
      for (const g of await repos.goals.list()) if (g.dueDate && g.dueDate <= today)
        fireOnce(`g${g.id}@${g.dueDate}`, `${t('goal')}: ${g.title}`);
      if (changed) { try { localStorage.setItem('mihwar.fired', JSON.stringify(f)); } catch { /* ignore */ } }
    }
    let n = 0;
    const tick = async () => {
      const s = useTimer.getState();
      if (s.running && !s.paused && s.targetSec && s.elapsedSec() >= s.targetSec) {
        try { await s.finish(); say(t('timerDone')); } catch { /* surfaced on next manual finish */ }
      }
      try {
        const due = await db.table<Reminder>('reminders').filter(r => r.enabled && !r.deletedAt && r.fireAt <= Date.now()).toArray();
        for (const r of due) { await repos.reminders.update(r.id, { enabled: false }); say(r.title); }
        if (n++ % 6 === 0) { await daily(); await syncReminders(); }
      } catch { /* offline / storage hiccup: retry on next tick */ }
    };
    tick();
    const i = setInterval(tick, 5000);
    return () => clearInterval(i);
  }, [t, showToast]);
  return null;
}
