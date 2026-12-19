import { addDays, format, parseISO } from 'date-fns';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

/** days: weekdays the habit is scheduled (0=Sun..6=Sat). done: set of 'yyyy-MM-dd'. */
export function streaks(days: number[], done: Set<string>, today: Date) {
  const sched = (d: Date) => days.includes(d.getDay());
  // current: walk back from today; an unfinished *today* doesn't break the streak yet
  let current = 0;
  let d = today;
  if (sched(d) && !done.has(iso(d))) d = addDays(d, -1);
  for (let i = 0; i < 3650; i++, d = addDays(d, -1)) {
    if (!sched(d)) continue;
    if (done.has(iso(d))) current++; else break;
  }
  // best: scan sorted completions
  const sorted = [...done].sort();
  let best = 0, run = 0;
  if (sorted.length) {
    let cur = parseISO(sorted[0]);
    const end = parseISO(sorted[sorted.length - 1]);
    for (; cur <= end; cur = addDays(cur, 1)) {
      if (!sched(cur)) continue;
      if (done.has(iso(cur))) best = Math.max(best, ++run); else run = 0;
    }
  }
  return { current, best: Math.max(best, current) };
}
