/**
 * The one place for pregnancy week and due-date maths. Everything counts local
 * calendar days, never hours: the time of day stored with a due date (noon for a
 * picked date) must not decide when the week changes, and a day is 23 or 25
 * hours long when the clocks change. The week changes at local midnight.
 *
 * functions/src/systemPrompt.ts has the same rule for Ask, in the phone's time zone.
 */

const PREGNANCY_DAYS = 280;

/** Calendar days as whole numbers, so subtracting two gives the days between them. */
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;

/** Whole calendar days from `from` to `to` (0 = same day, 1 = the day after, negative = before). */
export const calendarDaysBetween = (from: Date, to: Date) => dayNumber(to) - dayNumber(from);

/** The first day of the pregnancy: 40 weeks before the due date, at local midnight. */
export const pregnancyStart = (due: Date) => new Date(due.getFullYear(), due.getMonth(), due.getDate() - PREGNANCY_DAYS);

/** Completed weeks since the start, unlimited (can be 0, negative or past 42). */
export const rawWeekOn = (due: Date, date: Date) => Math.floor((PREGNANCY_DAYS - calendarDaysBetween(date, due)) / 7);

/** The pregnancy week on `date`, from 1 to 42. */
export const weekOn = (due: Date, date: Date) => Math.max(1, Math.min(42, rawWeekOn(due, date)));

/** The day week `week` starts, at local midnight. */
export const weekStartDay = (due: Date, week: number) =>
  new Date(due.getFullYear(), due.getMonth(), due.getDate() - PREGNANCY_DAYS + week * 7);

/** Days left: 0 on the due date, negative after it. */
export const daysToGo = (due: Date, now = new Date()) => calendarDaysBetween(now, due);
