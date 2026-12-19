import { useEffect } from 'react';
import { db } from './db/db';
import { repos } from './db/repo';
import { useT } from './i18n/i18n';
import { useUI } from './ui/store';
import { notify } from './ui/notify';
import { useTimer } from './features/time/timerStore';
import type { Reminder } from './db/schema';

/** Background-in-page jobs: due reminders and timer completion. Works while the app is open. */
export function Runners() {
  const t = useT(); const { showToast } = useUI();
  useEffect(() => {
    const i = setInterval(async () => {
      const s = useTimer.getState();
      if (s.running && !s.paused && s.targetSec && s.elapsedSec() >= s.targetSec) { await s.finish(); showToast(t('timerDone')); notify('مِحْوَر', t('timerDone')); }
      try {
        const due = await db.table<Reminder>('reminders').filter(r => r.enabled && !r.deletedAt && r.fireAt <= Date.now()).toArray();
        for (const r of due) { await repos.reminders.update(r.id, { enabled: false }); showToast(r.title); notify('مِحْوَر', r.title); }
      } catch { /* ignore */ }
    }, 5000);
    return () => clearInterval(i);
  }, [t, showToast]);
  return null;
}
