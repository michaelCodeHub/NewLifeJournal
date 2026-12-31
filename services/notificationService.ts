import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildWeekDoc } from '../constants/pregnancyWeeks';
import { rawWeekOn, weekStartDay } from '../lib/pregnancyDates';

// Configure how notifications appear when app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface NotificationSettings {
  visitReminders: boolean;    // 9am the day before each day with an appointment
  weeklyMilestone: boolean;   // "You're now week N", 9am on the day each new week starts
  kickCountReminder: boolean; // repeats daily at 8pm
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  visitReminders: true,
  weeklyMilestone: true,
  kickCountReminder: true,
};

/** Android 8+ only shows notifications posted to a channel. */
const CHANNEL_ID = 'reminders';
const ensureChannel = async () => {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  await ensureChannel();
  const existing = await Notifications.getPermissionsAsync() as any;
  if (existing.granted || existing.status === 'granted') return true;
  const result = await Notifications.requestPermissionsAsync() as any;
  return result.granted || result.status === 'granted';
};

/**
 * How many appointment days are scheduled at a time, soonest first. iOS keeps only 64
 * pending notifications per app; this leaves room for the weekly and kick reminders.
 */
export const APPOINTMENT_DAYS_AHEAD = 50;

/** When the reminder for an appointment on `day` arrives: 9am the day before. */
export const appointmentReminderAt = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1, 9);

/**
 * One-off: 9am the day before a day with one or more appointments. The text is the same
 * for every appointment on purpose: no health detail on the lock screen (approved
 * 2026-12-23). The day is the identifier, so a day never gets two.
 */
export const scheduleAppointmentReminder = async (day: Date, now = new Date()): Promise<string | null> => {
  const date = appointmentReminderAt(day);
  if (date <= now) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return Notifications.scheduleNotificationAsync({
    identifier: `visit-${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`,
    content: {
      title: 'Appointment tomorrow',
      body: 'Open Zamevi to see the details.',
      data: { type: 'visit' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
  });
};

/** How many upcoming week changes are scheduled at a time (re-synced on every app open). */
export const WEEK_UPDATES_AHEAD = 8;

/**
 * The next week changes, each at 9am on the day the week starts, stopping at week 40.
 * Starts from the week we are in: on its first day the app already shows it, but its
 * 9am may still be to come.
 */
export const upcomingWeekStarts = (dueDate: Date, now = new Date(), count = WEEK_UPDATES_AHEAD) => {
  const out: { week: number; date: Date }[] = [];
  for (let week = Math.max(1, rawWeekOn(dueDate, now)); week <= 40 && out.length < count; week++) {
    const at = weekStartDay(dueDate, week);
    at.setHours(9, 0, 0, 0);
    if (at > now) out.push({ week, date: at });
  }
  return out;
};

const withArticle = (noun: string) => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun.toLowerCase()}`;

/** "This week your baby is about the size of a lime." — from the bundled week content. */
export const weekUpdateBody = (week: number): string => {
  const size = buildWeekDoc(week)?.babySize;
  return size && !/not yet|n\/a/i.test(size)
    ? `This week your baby is about the size of ${withArticle(size)}. See what's new.`
    : "See how your baby is growing this week and what's changing for you.";
};

/**
 * "You're now week N" (PRD F29) for the next few week changes. A repeating
 * notification can't change its text, so each week is its own one-off,
 * identified `weekly-week-{N}`.
 */
export const scheduleWeekUpdates = async (dueDate: Date, now = new Date()): Promise<number> => {
  const upcoming = upcomingWeekStarts(dueDate, now);
  for (const { week, date } of upcoming) {
    await Notifications.scheduleNotificationAsync({
      identifier: `weekly-week-${week}`,
      content: {
        title: `You're now week ${week}`,
        body: weekUpdateBody(week),
        data: { type: 'milestone', week },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
    });
  }
  return upcoming.length;
};

/** Repeats every day at 8pm until turned off. */
export const scheduleKickReminder = async (): Promise<string | null> => {
  return Notifications.scheduleNotificationAsync({
    identifier: 'kick-reminder',
    content: {
      title: 'Kick count',
      body: "Take a few minutes to count your baby's movements.",
      data: { type: 'kick' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 20, minute: 0, channelId: CHANNEL_ID },
  });
};

export const cancelNotification = async (identifier: string): Promise<void> => {
  await Notifications.cancelScheduledNotificationAsync(identifier);
};

let lastInTurn: Promise<unknown> = Promise.resolve();
/**
 * Runs work on the scheduled reminders one at a time, in the order asked for. Two syncs
 * at once could bring back an old date, and one still running at sign-out could
 * schedule reminders after they were cleared.
 */
const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
  const result = lastInTurn.then(work);
  lastInTurn = result.catch(() => undefined);
  return result;
};

export const cancelAllNotifications = async (): Promise<void> => {
  if (Platform.OS === 'web') return;
  await inTurn(() => Notifications.cancelAllScheduledNotificationsAsync());
};

export const getScheduledNotifications = async (): Promise<Notifications.NotificationRequest[]> => {
  // Local scheduling doesn't exist on web; return nothing instead of throwing.
  if (Platform.OS === 'web') return [];
  return inTurn(() => Notifications.getAllScheduledNotificationsAsync());
};

/* ------------------------------------------------------------- settings */

const SETTINGS_KEY = 'notification_settings';

export const loadNotificationSettings = async (): Promise<NotificationSettings> => {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  return raw ? { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(raw) } : DEFAULT_NOTIFICATION_SETTINGS;
};

export const saveNotificationSettings = async (settings: NotificationSettings): Promise<void> => {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
};

/** True if the user already allowed notifications. Never prompts. */
export const hasNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  const perm = (await Notifications.getPermissionsAsync()) as any;
  return !!(perm.granted || perm.status === 'granted');
};

/* ----------------------------------------------------------------- sync */

const runSync = async (
  settings: NotificationSettings,
  { active, appointments, dueDate }: { active: boolean; appointments: Date[]; dueDate?: Date | null }
): Promise<void> => {
  await ensureChannel();
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    const id = n.identifier;
    // 'weekly-milestone' is the old repeating reminder; cleared so upgraded installs don't get both.
    if (id === 'weekly-milestone' || id.startsWith('weekly-week-') || id === 'kick-reminder' || id.startsWith('visit-')) {
      await cancelNotification(id);
    }
  }

  if (!active || !(await hasNotificationPermission())) return;
  if (settings.weeklyMilestone && dueDate) await scheduleWeekUpdates(dueDate);
  if (settings.kickCountReminder) await scheduleKickReminder();
  if (settings.visitReminders) {
    let left = APPOINTMENT_DAYS_AHEAD;
    for (const day of appointments) {
      if (left > 0 && (await scheduleAppointmentReminder(day))) left--;
    }
  }
};

/**
 * Make the device's scheduled reminders match the settings and the journal.
 * Safe to call as often as visits change: it clears every reminder this app
 * owns (including ones for visits that have since been moved or deleted) and
 * schedules the current set. `appointments` are the days from appointmentDays
 * (lib/journal.ts). Nothing is scheduled unless `active` (a pregnancy in
 * progress) and permission has already been granted.
 */
export const syncReminders: typeof runSync = async (settings, journal) => {
  if (Platform.OS === 'web') return;
  await inTurn(() => runSync(settings, journal));
};
