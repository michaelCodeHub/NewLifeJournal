import { shortDate } from './journal';

/** The kick counter's "Kicks per day" chart: one calendar week (Monday to Sunday) or one calendar month at a time. */
export type KickPeriodMode = 'week' | 'month';

export interface KickDay {
  date: Date;
  /** Movements counted that day; null for a day that hasn't come yet. */
  value: number | null;
  /** Under the bar. In a month only every seventh day has one, so they stay readable on a small phone. */
  label: string;
}

export interface KickPeriod {
  /** "Dec 14 – 20" or "December 2026". */
  title: string;
  days: KickDay[];
  total: number;
}

// Days are matched by their calendar date, never by adding up milliseconds: a day is
// 23 or 25 hours long when the clocks change.
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** First day of the period `offset` periods from the current one (0 = current, -1 = the one before). */
function periodStart(mode: KickPeriodMode, offset: number, now: Date): Date {
  if (mode === 'month') return new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const sinceMonday = (now.getDay() + 6) % 7;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday + offset * 7);
}

function weekTitle(start: Date, end: Date, now: Date): string {
  if (start.getFullYear() !== now.getFullYear() || end.getFullYear() !== now.getFullYear()) {
    const withYear = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    return start.getFullYear() === end.getFullYear()
      ? `${shortDate(start)} – ${withYear(end)}`
      : `${withYear(start)} – ${withYear(end)}`;
  }
  // "Dec 14 – 20", but "14 Dec – 20 Dec" where the day comes first.
  const monthFirst = !/^\d/.test(shortDate(start));
  return start.getMonth() === end.getMonth() && monthFirst
    ? `${shortDate(start)} – ${end.getDate()}`
    : `${shortDate(start)} – ${shortDate(end)}`;
}

export function kickPeriod(
  sessions: { date: Date; value: number }[],
  mode: KickPeriodMode,
  offset = 0,
  now = new Date()
): KickPeriod {
  const start = periodStart(mode, offset, now);
  const [y, m, d] = [start.getFullYear(), start.getMonth(), start.getDate()];
  const count = mode === 'week' ? 7 : new Date(y, m + 1, 0).getDate();

  const totals = new Map<string, number>();
  for (const s of sessions) totals.set(dayKey(s.date), (totals.get(dayKey(s.date)) ?? 0) + s.value);

  const days = Array.from({ length: count }, (_, i): KickDay => {
    const date = new Date(y, m, d + i);
    return {
      date,
      value: date.getTime() > now.getTime() ? null : (totals.get(dayKey(date)) ?? 0),
      label: mode === 'week' ? date.toLocaleDateString(undefined, { weekday: 'narrow' }) : i % 7 === 0 ? String(i + 1) : '',
    };
  });

  return {
    title:
      mode === 'week'
        ? weekTitle(start, days[days.length - 1].date, now)
        : start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    days,
    total: days.reduce((sum, day) => sum + (day.value ?? 0), 0),
  };
}
