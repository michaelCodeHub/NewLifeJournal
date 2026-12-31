import type { HospitalVisit, KickSession, Milestone, Symptom } from '../types';
import type { IconName } from '../components/ui/Icon';
import type { Tone } from '../components/ui/Surfaces';
import { calendarDaysBetween } from './pregnancyDates';
import { isTodayOrLater, isUpcomingVisit, kickSessionTitle, shortDate, symptomIcon, symptomTitle, visitIcon, visitTitle } from './journal';

/** Pure helpers behind the Home sections (Coming up · Recently logged · tip of the day). */

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** "Today" · "Tomorrow" · "Yesterday" · "In 6 days" · "3 days ago" · "Nov 2" (beyond a week). */
export function relativeDay(d: Date, now = new Date()): string {
  const n = calendarDaysBetween(now, d);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n > 1 && n <= 7) return `In ${n} days`;
  if (n < -1 && n >= -7) return `${-n} days ago`;
  return shortDate(d);
}

export interface UpcomingVisit {
  date: Date;
  /** The visit it came from: a dated future visit, or the visit that set this "next appointment". */
  title: string;
  icon: IconName;
  /** It's today, so the screens don't call it "next" or "coming up". */
  today: boolean;
}

/**
 * The next appointment from today on: a visit still to come (visitStage), or the "next
 * appointment" saved on a past visit — whichever comes first.
 * `only` narrows it to some days (Reminders: those whose reminder is still to come).
 */
export function nextAppointment(
  visits: HospitalVisit[],
  now = new Date(),
  only: (date: Date) => boolean = () => true
): UpcomingVisit | null {
  let best: UpcomingVisit | null = null;
  const consider = (date: Date, title: string, icon: IconName) => {
    if (!isTodayOrLater(date, now) || !only(date)) return;
    if (!best || date < best.date) best = { date, title, icon, today: calendarDaysBetween(now, date) === 0 };
  };
  for (const v of visits) {
    const date = v.date.toDate();
    if (isUpcomingVisit(v, now)) consider(date, visitTitle(v), visitIcon(v));
    const next = v.nextVisitDate?.toDate();
    if (next) consider(next, calendarDaysBetween(now, next) === 0 ? "Today's appointment" : 'Next appointment', 'calendar-outline');
  }
  return best;
}

/**
 * One colour per kind of pregnancy entry, the same everywhere: the timeline, Home's
 * Recently logged and the timeline's Add sheet (Priya, 2026-12-20). Baby kinds: BABY_LOOK.
 */
export const ENTRY_TONE: Record<RecentEntry['kind'], Tone> = {
  visit: 'green',
  symptom: 'orange',
  milestone: 'gold',
  kick: 'plum',
};

export interface RecentEntry {
  key: string;
  kind: 'visit' | 'symptom' | 'milestone' | 'kick';
  title: string;
  icon: IconName;
  date: Date;
}

/** The latest `count` journal entries (not in the future), newest first. */
export function recentEntries(
  {
    visits,
    symptoms,
    milestones,
    kickSessions = [],
  }: { visits: HospitalVisit[]; symptoms: Symptom[]; milestones: Milestone[]; kickSessions?: KickSession[] },
  count = 3,
  now = new Date()
): RecentEntry[] {
  const logged = (e: RecentEntry) => e.date.getTime() <= now.getTime();
  const all: RecentEntry[] = [
    // Visits by the shared rule, so this agrees with the timeline.
    ...visits.filter((v) => !isUpcomingVisit(v, now)).map((v) => ({ key: `v-${v.id}`, kind: 'visit' as const, title: visitTitle(v), icon: visitIcon(v), date: v.date.toDate() })),
    ...symptoms.map((s) => ({ key: `s-${s.id}`, kind: 'symptom' as const, title: symptomTitle(s), icon: symptomIcon(s), date: s.date.toDate() })),
    ...milestones.map((m) => ({ key: `m-${m.id}`, kind: 'milestone' as const, title: m.title, icon: 'star-outline' as IconName, date: m.date.toDate() })),
    ...kickSessions.map((k) => ({ key: `k-${k.id}`, kind: 'kick' as const, title: kickSessionTitle(k), icon: 'footsteps-outline' as IconName, date: k.date.toDate() })),
  ];
  return all
    .filter((e) => e.kind === 'visit' || logged(e))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, count);
}

/** One of the week's tips, changing once a day (stable for the whole day). */
export function tipOfTheDay(tips: string[], now = new Date()): string | null {
  if (!tips.length) return null;
  const dayNumber = Math.floor(startOfDay(now).getTime() / DAY);
  return tips[((dayNumber % tips.length) + tips.length) % tips.length];
}
