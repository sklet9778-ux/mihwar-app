import { addDays, addMonths, addWeeks, addYears, format, getDaysInMonth, parseISO } from 'date-fns';
export const FREQS = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;

const parseRule = (rrule: string) => ({
  freq: /FREQ=(\w+)/.exec(rrule)?.[1],
  interval: Math.max(1, Math.floor(Number(/INTERVAL=(\d+)/.exec(rrule)?.[1] ?? 1)) || 1),
  anchor: Number(/ANCHOR=(\d{1,2})/.exec(rrule)?.[1] ?? 0) || null,
});

/**
 * Pin the monthly/yearly anchor day into the rule (e.g. due Jan 31 ->
 * "FREQ=MONTHLY;ANCHOR=31") so Feb 28 is followed by Mar 31, not Mar 28.
 * No-op for daily/weekly rules or when an anchor is already present.
 */
export function withAnchor(rrule: string, dueDate?: string): string {
  const { freq, anchor } = parseRule(rrule);
  if (anchor || (freq !== 'MONTHLY' && freq !== 'YEARLY') || !dueDate) return rrule;
  const d = parseISO(dueDate);
  return Number.isNaN(d.getTime()) ? rrule : `${rrule};ANCHOR=${d.getDate()}`;
}

function step(freq: string | undefined, interval: number, anchor: number | null, from: Date): Date {
  if (freq === 'DAILY') return addDays(from, interval);
  if (freq === 'WEEKLY') return addWeeks(from, interval);
  const next = freq === 'MONTHLY' ? addMonths(from, interval) : addYears(from, interval);
  if (anchor) next.setDate(Math.min(anchor, getDaysInMonth(next)));
  return next;
}

/**
 * Next due date for a simple rule like "FREQ=WEEKLY" (optional ;INTERVAL=n,
 * ;ANCHOR=day). Overdue catch-up: if `from` is in the past, advance by whole
 * intervals (preserving weekday / anchor day) until the result is strictly
 * after today, so completing a long-overdue task once lands on the next
 * future occurrence instead of another overdue one.
 */
export function nextDue(rrule: string, from?: string, today = new Date()): string {
  const { freq, interval, anchor } = parseRule(rrule);
  const parsed = from ? parseISO(from) : today;
  let d = Number.isNaN(parsed.getTime()) ? today : parsed;
  const todayStr = format(today, 'yyyy-MM-dd');
  // At least one step; then keep stepping while still due today or earlier.
  for (let i = 0; i < 10000; i++) {
    d = step(freq, interval, anchor, d);
    if (format(d, 'yyyy-MM-dd') > todayStr) break;
  }
  return format(d, 'yyyy-MM-dd');
}
