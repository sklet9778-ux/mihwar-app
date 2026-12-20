import { useEffect } from 'react';
import { format } from 'date-fns';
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
      const now = new Date(); const today = format(now, 'yyyy-MM-dd'); const hhmm = format(now, 'HH:mm'); const f = readFired(); let changed = false;
      const fire = (key: string, msg: string) => { if (f[key] === today) return; f[key] = today; changed = true; say(msg); };
      for (const h of await repos.habits.list()) if (h.time && h.days.includes(now.getDay()) && hhmm >= h.time) {
        const done = await db.table('habitLogs').where('[habitId+date]').equals([h.id, today]).filter((l: any) => !l.deletedAt).count(); if (!done) fire('h' + h.id, h.title); }
      for (const l of await db.table('lessons').filter((x: any) => !x.deletedAt && !x.done && x.reviewAt === today).toArray()) fire('l' + l.id, `${t('reviewDate')}: ${l.title}`);
      for (const g of await repos.goals.list()) if (g.dueDate === today) fire('g' + g.id, `${t('goal')}: ${g.title}`);
      if (changed) { try { localStorage.setItem('mihwar.fired', JSON.stringify(f)); } catch { /* ignore */ } }
    }
    let n = 0;
    const i = setInterval(async () => {
      const s = useTimer.getState();
      if (s.running && !s.paused && s.targetSec && s.elapsedSec() >= s.targetSec) { await s.finish(); say(t('timerDone')); }
      try {
        const due = await db.table<Reminder>('reminders').filter(r => r.enabled && !r.deletedAt && r.fireAt <= Date.now()).toArray();
        for (const r of due) { await repos.reminders.update(r.id, { enabled: false }); say(r.title); }
        if (n++ % 6 === 0) { await daily(); await syncReminders(); }
      } catch { /* ignore */ }
    }, 5000);
    return () => clearInterval(i);
  }, [t, showToast]);
  return null;
}
