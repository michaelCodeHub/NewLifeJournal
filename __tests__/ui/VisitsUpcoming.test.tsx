import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import VisitsScreen from '../../app/(pregnancy)/visits';
import { ThemeProvider } from '../../context/ThemeContext';
import { appointmentDays, longDate, splitVisits } from '../../lib/journal';
import { nextAppointment, recentEntries } from '../../lib/homeFeed';
import { generateReportHTML } from '../../utils/exportUtils';
import { getWeightDataPoints } from '../../utils/chartUtils';
import { buildTimelineSummary } from '../../utils/shareUtils';

/** iPhone feedback, item 1: a visit can be dated in the future, and is never shown as one that happened. */

const mockIn = (days: number) => {
  const d = new Date(Date.now() + days * 86400000);
  return { toDate: () => d, toMillis: () => d.getTime() };
};
const mockVisits = [
  { id: 'far', date: mockIn(30), week: 29, type: 'ultrasound', label: 'Growth scan', weight: 80 },
  { id: 'soon', date: mockIn(3), week: 25, type: 'checkup', label: 'Midwife' },
  { id: 'old', date: mockIn(-3), week: 25, type: 'checkup', label: 'Old checkup', weight: 70, nextVisitDate: mockIn(10) },
];
const mockUpdate = jest.fn(async (..._args: unknown[]) => {});
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1' },
    hospitalVisits: mockVisits,
    loading: false,
    addHospitalVisit: jest.fn(),
    updateHospitalVisit: mockUpdate,
    deleteHospitalVisit: jest.fn(),
  }),
}));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));

const open = async (params: Record<string, string> = {}) => {
  await AsyncStorage.clear();
  (useLocalSearchParams as jest.Mock).mockReturnValue(params);
  await render(
    <ThemeProvider>
      <VisitsScreen />
    </ThemeProvider>
  );
};
afterEach(() => (useLocalSearchParams as jest.Mock).mockReturnValue({}));

it('shows the soonest future visit as the next appointment, and lists Upcoming before History', async () => {
  await open();
  expect(screen.getByText(longDate(mockVisits[1].date.toDate()))).toBeOnTheScreen();
  const rows = screen.getAllByText(/^(Upcoming|History|Growth scan|Midwife|Old checkup)$/).map((n) => n.props.children);
  expect(rows).toEqual(['Midwife', 'Upcoming', 'Midwife', 'Growth scan', 'History', 'Old checkup']);
});

it('lets the date be any day, past or future', async () => {
  await open({ add: '1' });
  await fireEvent.press(await screen.findByLabelText(/^Date:/));
  const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.DatePicker');
  expect(picker).toBeTruthy();
  expect(picker.props.range).toBeUndefined();
});

it('keeps a future date when a visit is edited', async () => {
  await open();
  await fireEvent.press(screen.getByLabelText('Edit Growth scan'));
  await fireEvent.press(await screen.findByText('Save changes'));
  await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith('far', expect.objectContaining({ date: mockVisits[0].date.toDate() })));
});

it('is the next appointment on Home, and stays out of the charts and the shared summary', () => {
  const visits = mockVisits as never;
  expect(nextAppointment(visits)?.title).toBe('Midwife');
  expect(getWeightDataPoints(visits).map((p) => p.weight)).toEqual([70]);
  expect(buildTimelineSummary({} as never, visits, [], [], 25)).toMatchObject({ totalVisits: 1, latestWeight: 70 });
});

describe('a visit dated today', () => {
  const now = new Date(2026, 11, 31, 18);
  const on = (d: Date) => ({ toDate: () => d, toMillis: () => d.getTime() });
  const visit = (id: string, date: Date, more = {}) => ({ id, week: 31, type: 'checkup', label: id, date: on(date), ...more });
  const noonToday = new Date(2026, 11, 31, 12);
  const at = (visits: unknown[], when = now) => {
    const { today, upcoming, past } = splitVisits(visits as never, when);
    return [today, upcoming, past].map((list) => list.map((v) => v.id));
  };

  it('is "today" from midnight to midnight, however its time was stored', () => {
    const visits = [visit('picked', noonToday), visit('default', new Date(2026, 11, 31, 9, 41))];
    for (const h of [0, 9, 12, 18, 23]) expect(at(visits, new Date(2026, 11, 31, h, 59))).toEqual([['default', 'picked'], [], []]);
    expect(at(visits, new Date(2026, 11, 30, 23, 59))).toEqual([[], ['default', 'picked'], []]);
    expect(at(visits, new Date(2027, 0, 1, 0, 0))).toEqual([[], [], ['picked', 'default']]);
  });

  it.each([
    ['a weight', { weight: 70 }],
    ['a blood pressure', { bloodPressure: '120/80' }],
    ['the next appointment', { nextVisitDate: on(new Date(2027, 0, 14, 12)) }],
  ])('with %s has happened', (_name, more) => {
    expect(at([visit('done', noonToday, more)], new Date(2026, 11, 31, 8))).toEqual([[], [], ['done']]);
  });

  it('is treated the same on Home, and a finished one is in Recently logged at once', () => {
    const plain = [visit('plain', noonToday)] as never;
    expect(nextAppointment(plain, now)?.title).toBe('plain');
    expect(recentEntries({ visits: plain, symptoms: [], milestones: [] }, 3, now)).toEqual([]);
    const done = [visit('done', noonToday, { weight: 70, nextVisitDate: on(new Date(2027, 0, 14, 12)) })] as never;
    const morning = new Date(2026, 11, 31, 8);
    expect(nextAppointment(done, morning)?.title).toBe('Next appointment');
    expect(recentEntries({ visits: done, symptoms: [], milestones: [] }, 3, morning).map((e) => e.title)).toEqual(['done']);
  });

  it('with a weight is in the chart and the shared summary right away; without one it waits', () => {
    const today = new Date();
    const visits = [visit('done', today, { weight: 71 }), visit('plain', today)] as never;
    expect(getWeightDataPoints(visits).map((p) => p.weight)).toEqual([71]);
    expect(buildTimelineSummary({} as never, visits, [], [], 31)).toMatchObject({ totalVisits: 1, latestWeight: 71 });
  });

  it('is marked "(today)" in the PDF, a later one "(upcoming)", a past one not at all', () => {
    const today = new Date();
    const day = (n: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n, 12);
    const html = generateReportHTML(
      { motherName: 'A', dueDate: on(day(60)), createdAt: on(today) } as never,
      [visit('one', day(0)), visit('two', day(1)), visit('three', day(-1))] as never,
      [],
      [],
      31
    );
    expect(html).toContain('<td>one (today)</td>');
    expect(html).toContain('<td>two (upcoming)</td>');
    expect(html).toContain('<td>three</td>');
  });

  it('days for reminders: future visits and next appointments, one per day, by the same rule', () => {
    const days = appointmentDays(
      [
        visit('past', new Date(2026, 11, 20, 12), { nextVisitDate: on(new Date(2027, 0, 14, 12)) }),
        visit('same day', new Date(2027, 0, 14, 12)),
        visit('soon', new Date(2027, 0, 4, 12), { nextVisitDate: on(new Date(2027, 1, 1, 12)) }),
        visit('done today', noonToday, { weight: 70 }),
        visit('old next', new Date(2026, 11, 1, 12), { nextVisitDate: on(new Date(2026, 11, 20, 12)) }),
      ] as never,
      now
    );
    expect(days).toEqual([new Date(2027, 0, 4), new Date(2027, 0, 14), new Date(2027, 1, 1)]);
  });
});
