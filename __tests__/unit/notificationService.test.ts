import {
  requestNotificationPermission,
  scheduleAppointmentReminder,
  getScheduledNotifications,
  scheduleWeekUpdates,
  upcomingWeekStarts,
  weekUpdateBody,
  scheduleKickReminder,
  cancelNotification,
  cancelAllNotifications,
  syncReminders,
  DEFAULT_NOTIFICATION_SETTINGS,
} from '../../services/notificationService';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('notification-id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily', WEEKLY: 'weekly' },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

import * as Notifications from 'expo-notifications';

const mockGetPermissions = Notifications.getPermissionsAsync as jest.Mock;
const mockRequestPermissions = Notifications.requestPermissionsAsync as jest.Mock;
const mockSchedule = Notifications.scheduleNotificationAsync as jest.Mock;
const mockCancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const mockCancelAll = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── DEFAULT_NOTIFICATION_SETTINGS ───────────────────────────────────────────
describe('DEFAULT_NOTIFICATION_SETTINGS', () => {
  it('has all three settings enabled by default', () => {
    expect(DEFAULT_NOTIFICATION_SETTINGS.visitReminders).toBe(true);
    expect(DEFAULT_NOTIFICATION_SETTINGS.weeklyMilestone).toBe(true);
    expect(DEFAULT_NOTIFICATION_SETTINGS.kickCountReminder).toBe(true);
  });
});

// ─── requestNotificationPermission ───────────────────────────────────────────
describe('requestNotificationPermission', () => {
  it('returns false on web platform', async () => {
    // Re-mock Platform.OS to 'web' for this test
    const RN = require('react-native');
    const original = RN.Platform.OS;
    RN.Platform.OS = 'web';

    const result = await requestNotificationPermission();
    expect(result).toBe(false);

    RN.Platform.OS = original;
  });

  it('returns true immediately if permission is already granted', async () => {
    mockGetPermissions.mockResolvedValueOnce({ status: 'granted' });

    const result = await requestNotificationPermission();
    expect(result).toBe(true);
    expect(mockRequestPermissions).not.toHaveBeenCalled();
  });

  it('requests permission and returns true when granted', async () => {
    mockGetPermissions.mockResolvedValueOnce({ status: 'undetermined' });
    mockRequestPermissions.mockResolvedValueOnce({ status: 'granted' });

    const result = await requestNotificationPermission();
    expect(result).toBe(true);
    expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
  });

  it('returns false when permission is denied', async () => {
    mockGetPermissions.mockResolvedValueOnce({ status: 'undetermined' });
    mockRequestPermissions.mockResolvedValueOnce({ status: 'denied' });

    const result = await requestNotificationPermission();
    expect(result).toBe(false);
  });
});

// ─── scheduleAppointmentReminder ─────────────────────────────────────────────
describe('scheduleAppointmentReminder', () => {
  const now = new Date(2027, 0, 2, 12);

  it('9am the day before, one per day, with the approved text and no health detail or time', async () => {
    await scheduleAppointmentReminder(new Date(2027, 0, 5), now);
    expect(mockSchedule).toHaveBeenCalledWith({
      identifier: 'visit-2027-01-05',
      content: { title: 'Appointment tomorrow', body: 'Open Zamevi to see the details.', data: { type: 'visit' } },
      trigger: { type: 'date', date: new Date(2027, 0, 4, 9), channelId: 'reminders' },
    });
  });

  it('nothing when 9am the day before has passed', async () => {
    expect(await scheduleAppointmentReminder(new Date(2027, 0, 3), now)).toBeNull();
    expect(mockSchedule).not.toHaveBeenCalled();
  });
});

// ─── week updates (PRD F29) ──────────────────────────────────────────────────
describe('week updates', () => {
  const DAY = 86400000;
  // Due date → LMP is 280 days earlier; week N starts N*7 days after LMP.
  const due = new Date(2027, 0, 30, 12);
  const lmp = due.getTime() - 280 * DAY;

  it('lists the next week starts at 9am, oldest first, up to week 40', () => {
    const now = new Date(lmp + 20 * 7 * DAY + 2 * DAY); // in week 20
    const list = upcomingWeekStarts(due, now, 8);
    expect(list.map((x) => x.week)).toEqual([21, 22, 23, 24, 25, 26, 27, 28]);
    expect(list[0].date.getHours()).toBe(9);
    expect(upcomingWeekStarts(due, new Date(lmp + 38 * 7 * DAY + DAY), 8).map((x) => x.week)).toEqual([39, 40]);
  });

  it('says how big the baby is that week', () => {
    expect(weekUpdateBody(21)).toMatch(/^This week your baby is about the size of (a|an) /);
  });

  it("schedules one dated notification per week, titled \"You're now week N\"", async () => {
    const n = await scheduleWeekUpdates(due, new Date(lmp + 30 * 7 * DAY));
    expect(n).toBe(8);
    const first = mockSchedule.mock.calls[0][0];
    expect(first.identifier).toBe('weekly-week-31');
    expect(first.content.title).toBe("You're now week 31");
    expect(first.trigger.type).toBe('date');
  });
});

// ─── scheduleKickReminder ────────────────────────────────────────────────────
describe('scheduleKickReminder', () => {
  it('uses identifier kick-reminder', async () => {
    await scheduleKickReminder();

    expect(mockSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ identifier: 'kick-reminder' })
    );
  });

  it('repeats every day at 8pm', async () => {
    await scheduleKickReminder();

    const call = mockSchedule.mock.calls[0][0];
    expect(call.trigger).toEqual(expect.objectContaining({ type: 'daily', hour: 20, minute: 0 }));
  });
});

// ─── cancelNotification ──────────────────────────────────────────────────────
describe('cancelNotification', () => {
  it('calls cancelScheduledNotificationAsync with the given identifier', async () => {
    await cancelNotification('kick-reminder');
    expect(mockCancel).toHaveBeenCalledWith('kick-reminder');
  });
});

// ─── cancelAllNotifications ──────────────────────────────────────────────────
describe('cancelAllNotifications', () => {
  it('calls cancelAllScheduledNotificationsAsync', async () => {
    await cancelAllNotifications();
    expect(mockCancelAll).toHaveBeenCalledTimes(1);
  });
});

// ─── syncReminders ───────────────────────────────────────────────────────────
describe('syncReminders', () => {
  const mockGetAll = Notifications.getAllScheduledNotificationsAsync as jest.Mock;
  const inDays = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);
  const day = (n: number) => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate() + n);
  };
  const idOf = (d: Date) =>
    `visit-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  beforeEach(() => {
    mockGetPermissions.mockResolvedValue({ granted: true, status: 'granted' });
  });

  it("clears every reminder it owns, including ones for deleted visits, but not others", async () => {
    mockGetAll.mockResolvedValueOnce([
      { identifier: 'kick-reminder' },
      { identifier: 'weekly-milestone' },
      { identifier: 'weekly-week-12' },
      { identifier: 'visit-deleted' },
      { identifier: 'something-else' },
    ]);
    await syncReminders(DEFAULT_NOTIFICATION_SETTINGS, { active: true, appointments: [] });
    expect(mockCancel).toHaveBeenCalledWith('kick-reminder');
    expect(mockCancel).toHaveBeenCalledWith('visit-deleted');
    expect(mockCancel).toHaveBeenCalledWith('weekly-milestone');
    expect(mockCancel).toHaveBeenCalledWith('weekly-week-12');
    expect(mockCancel).not.toHaveBeenCalledWith('something-else');
  });

  it('schedules the weekly, kick and appointment reminders', async () => {
    await syncReminders(DEFAULT_NOTIFICATION_SETTINGS, {
      active: true,
      dueDate: inDays(100),
      appointments: [new Date(), day(5)],
    });
    const ids: string[] = mockSchedule.mock.calls.map((c) => c[0].identifier);
    expect(ids.filter((id) => id.startsWith('weekly-week-'))).toHaveLength(8);
    expect(ids.slice(-2)).toEqual(['kick-reminder', idOf(day(5))]);
  });

  it('respects switched-off settings', async () => {
    await syncReminders(
      { visitReminders: false, weeklyMilestone: true, kickCountReminder: false },
      { active: true, dueDate: inDays(100), appointments: [day(5)] }
    );
    const ids: string[] = mockSchedule.mock.calls.map((c) => c[0].identifier);
    expect(ids.length).toBe(8);
    expect(ids.every((id) => id.startsWith('weekly-week-'))).toBe(true);
  });

  it('schedules nothing once the pregnancy is no longer active', async () => {
    await syncReminders(DEFAULT_NOTIFICATION_SETTINGS, {
      active: false,
      appointments: [day(5)],
    });
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('never prompts for permission and schedules nothing without it', async () => {
    mockGetPermissions.mockResolvedValue({ granted: false, status: 'denied' });
    await syncReminders(DEFAULT_NOTIFICATION_SETTINGS, { active: true, appointments: [] });
    expect(mockRequestPermissions).not.toHaveBeenCalled();
    expect(mockSchedule).not.toHaveBeenCalled();
  });

  it('stays under the 64 pending notifications iOS keeps, dropping the furthest appointments', async () => {
    const days = Array.from({ length: 80 }, (_, i) => day(i));
    await syncReminders(DEFAULT_NOTIFICATION_SETTINGS, { active: true, dueDate: inDays(200), appointments: days });
    const ids: string[] = mockSchedule.mock.calls.map((c) => c[0].identifier);
    expect(ids).toHaveLength(8 + 1 + 50);
    const visits = ids.filter((id) => id.startsWith('visit-'));
    expect(visits).not.toContain(idOf(day(0)));
    expect(visits).toContain(idOf(day(3)));
    expect(visits).not.toContain(idOf(day(60)));
  });

  describe('one at a time', () => {
    const phone = new Map<string, unknown>();
    beforeEach(() => {
      phone.clear();
      const slow = () => new Promise((r) => setTimeout(r, 2));
      mockSchedule.mockImplementation(async (r: { identifier: string }) => {
        await slow();
        phone.set(r.identifier, r);
        return r.identifier;
      });
      mockCancel.mockImplementation(async (id: string) => void phone.delete(id));
      mockCancelAll.mockImplementation(async () => phone.clear());
      mockGetAll.mockImplementation(async () => [...phone.values()]);
    });
    afterEach(() => {
      mockSchedule.mockReset().mockResolvedValue('notification-id');
      mockCancel.mockReset().mockResolvedValue(undefined);
      mockCancelAll.mockReset().mockResolvedValue(undefined);
      mockGetAll.mockReset().mockResolvedValue([]);
    });
    const only = { visitReminders: true, weeklyMilestone: false, kickCountReminder: false };
    const sync = (...appointments: Date[]) => syncReminders(only, { active: true, appointments });

    it('an edited date replaces the old one, even while the first sync is still running', async () => {
      void sync(day(5));
      void sync(day(9));
      expect((await getScheduledNotifications()).map((n) => n.identifier)).toEqual([idOf(day(9))]);
    });

    it('signing out during a sync leaves nothing scheduled', async () => {
      void sync(day(5), day(6), day(7));
      await cancelAllNotifications();
      expect(phone.size).toBe(0);
    });

    it('a failed sync does not stop the next one', async () => {
      mockGetAll.mockRejectedValueOnce(new Error('native'));
      await expect(sync(day(5))).rejects.toThrow('native');
      await sync(day(6));
      expect([...phone.keys()]).toEqual([idOf(day(6))]);
    });
  });
});
