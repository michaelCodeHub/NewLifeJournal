import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import NotificationsScreen from '../../app/(pregnancy)/notifications';
import TimelineScreen from '../../app/(pregnancy)/(tabs)/timeline';
import VisitsScreen from '../../app/(pregnancy)/visits';
import { ToastProvider } from '../../components/ui';
import { ThemeProvider } from '../../context/ThemeContext';
import { nextAppointment } from '../../lib/homeFeed';
import { appointmentReminderAt } from '../../services/notificationService';

/** Rosa, 2026-12-31: on the day itself an appointment isn't "next", and its reminder has already come. */

const day = (n: number, h = 12) => {
  const t = new Date();
  const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n, h);
  return { toDate: () => d, toMillis: () => d.getTime() };
};
let mockVisits: unknown[] = [];
const mockPregnancy = { id: 'p1', status: 'active' }; // one object, as in the app: a new one each render would re-sync forever
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => {}),
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
}));
jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('../../components/MilestoneSheet', () => ({ MilestoneSheet: () => null }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' } }),
  useOptionalAuth: () => ({ user: { uid: 'u1' } }),
}));
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: mockPregnancy,
    hospitalVisits: mockVisits,
    symptoms: [],
    milestones: [],
    kickSessions: [],
    loading: false,
    getCurrentWeek: () => 31,
  }),
}));

const visit = (id: string, date: unknown, more = {}) => ({ id, date, week: 31, type: 'checkup', label: id, ...more });
const show = async (Screen: React.ComponentType, visits: unknown[]) => {
  mockVisits = visits;
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  (useRouter as jest.Mock).mockReturnValue({ push: jest.fn(), setParams: jest.fn() });
  return render(
    <ThemeProvider>
      <ToastProvider>
        <Screen />
      </ToastProvider>
    </ThemeProvider>
  );
};

it('Visits says "Today\'s appointment" on the day, even with notes', async () => {
  await show(VisitsScreen, [visit('Scan', day(0), { notes: 'Went well, all normal' }), visit('Later', day(9))]);
  expect(screen.getByText("Today's appointment")).toBeOnTheScreen();
  expect(screen.queryByText('Next appointment')).toBeNull();
  expect(screen.getByText('Today')).toBeOnTheScreen(); // still listed under Today: notes don't mark it done
});

it('Visits moves on to the next one when today\'s is done', async () => {
  await show(VisitsScreen, [visit('Scan', day(0), { weight: 70 }), visit('Later', day(9))]);
  expect(screen.getByText('Next appointment')).toBeOnTheScreen();
  expect(screen.queryByText("Today's appointment")).toBeNull();
});

it.each([
  ['different times', [day(0, 15), day(0, 9), day(0, 12)], ['B', 'C', 'A']],
  ['the same time', [day(0), day(0), day(0)], ['A', 'B', 'C']],
])("today's visits are in the same order in Visits and Timeline: %s", async (_name, [a, b, c], order) => {
  const visits = [visit('A', a), visit('B', b), visit('C', c)];
  const rows = () => screen.getAllByLabelText(/^(Edit|Options for) [ABC]$/).map((n) => n.props.accessibilityLabel.slice(-1));
  const { unmount } = await show(VisitsScreen, visits);
  expect(rows()).toEqual(order);
  await unmount();
  await show(TimelineScreen, visits);
  expect(rows()).toEqual(order);
});

describe('the Reminders subtitle', () => {
  it("skips today's appointment", async () => {
    await show(NotificationsScreen, [visit('Scan', day(0)), visit('Later', day(9))]);
    expect(await screen.findByText(/^Next: .* · Later$/)).toBeOnTheScreen();
    expect(screen.queryByText(/Scan/)).toBeNull();
  });

  it('goes back to the general text when no reminder is left', async () => {
    await show(NotificationsScreen, [visit('Scan', day(0))]);
    expect(await screen.findByText('Get reminded 1 day before appointments')).toBeOnTheScreen();
  });

  it("skips tomorrow's once its reminder has come, at 9am today", () => {
    const at = (d: Date) => ({ toDate: () => d });
    const visits = [visit('Tomorrow', at(new Date(2027, 0, 1, 12))), visit('Later', at(new Date(2027, 0, 8, 12)))] as never;
    const next = (now: Date) => nextAppointment(visits, now, (d) => appointmentReminderAt(d) > now)?.title;
    expect(next(new Date(2026, 11, 31, 8, 59))).toBe('Tomorrow');
    expect(next(new Date(2026, 11, 31, 9, 0))).toBe('Later');
  });
});
