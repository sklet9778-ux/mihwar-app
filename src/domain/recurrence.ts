import { addDays, addMonths, addWeeks, addYears, format, parseISO } from 'date-fns';
export const FREQS = ['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'] as const;
/** Next due date for a simple rule like "FREQ=WEEKLY" (optional ;INTERVAL=n). */
export function nextDue(rrule: string, from?: string, today = new Date()): string {
  const f = /FREQ=(\w+)/.exec(rrule)?.[1]; const n = Number(/INTERVAL=(\d+)/.exec(rrule)?.[1] ?? 1);
  const fn = f === 'DAILY' ? addDays : f === 'WEEKLY' ? addWeeks : f === 'MONTHLY' ? addMonths : addYears;
  return format(fn(from ? parseISO(from) : today, n), 'yyyy-MM-dd');
}
