import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Timestamp } from 'firebase/firestore';
import KickCounterScreen from '../../app/(pregnancy)/kickcounter';
import { KicksPerDay } from '../../components/timers';
import { ThemeProvider } from '../../context/ThemeContext';
import { ToastProvider } from '../../components/ui';

const mockSession = (id: string, date: Date, kickCount: number) => ({
  id,
  date: { toDate: () => date },
  week: 30,
  kickCount,
  durationMinutes: 24,
  targetReached: kickCount >= 10,
});
let mockSessions: ReturnType<typeof mockSession>[] = [];
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({
    pregnancy: { id: 'p1' },
    loading: false,
    getCurrentWeek: () => 30,
    kickSessions: mockSessions,
    kickSessionsLoading: false,
    deleteKickSession: jest.fn(),
  }),
}));
// Icons as plain elements, so the tests can see which ones are drawn.
jest.mock('../../components/ui/Icon', () => {
  const { createElement } = require('react');
  return { ...jest.requireActual('../../components/ui/Icon'), Icon: ({ name }: { name: string }) => createElement('TestIcon', { name }) };
});
const mockSave = jest.fn(async (..._args: unknown[]) => {});
jest.mock('../../services/firebase/kickCounterService', () => ({ addKickSession: (...args: unknown[]) => mockSave(...args) }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));

const wrap = (ui: React.ReactElement) =>
  render(
    <ThemeProvider>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>
  );

it('says "1 movement", and no longer shows the call-your-doctor card after a short session', async () => {
  mockSessions = [mockSession('a', new Date(), 1), mockSession('b', new Date(Date.now() - 86400000), 12)];
  await wrap(<KickCounterScreen />);
  expect(await screen.findByText('1 movement in 24 min')).toBeOnTheScreen();
  expect(screen.getByText('12 movements in 24 min')).toBeOnTheScreen();
  expect(screen.queryByText(/Your last session had/)).toBeNull();
});

/** Approved wording (Inès, 2026-12-23): change it only with a new approval. */
const ADVICE =
  "Every baby has their own pattern. If your baby is moving less than usual, or their movements change, call your doctor, midwife or labor ward now. Don't wait until tomorrow, whatever your count is.";
const JUDGING = /goal|reached|well done|great|fewer movements|within 2 hours/i;

const iconNames = () => screen.container.queryAll((n) => n.type === 'TestIcon').map((n) => String(n.props.name));

const expectNeutral = () => {
  expect(screen.getAllByText(ADVICE)).toHaveLength(1);
  expect(screen.queryByText(JUDGING)).toBeNull();
  expect(screen.queryByLabelText(JUDGING)).toBeNull();
  expect(iconNames()).toContain('footsteps-outline'); // the check below can see icons
  expect(iconNames().filter((n) => /checkmark|alert|warning/.test(n))).toEqual([]);
};

describe.each([
  ['low', 3],
  ['high', 12],
])('a %s count (%i)', (_name, count) => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    mockSave.mockClear();
    (Timestamp as unknown as { fromMillis: unknown }).fromMillis = (ms: number) => ({ toDate: () => new Date(ms) });
  });

  it('shows the same advice before, during and after a session, and never judges the count', async () => {
    mockSessions = [];
    await wrap(<KickCounterScreen />);
    // Before, with an empty history.
    await screen.findByText('No sessions yet');
    expectNeutral();

    // During: at the start and at the full count.
    await fireEvent.press(screen.getByLabelText('Start counting movements'));
    expectNeutral();
    for (let i = 0; i < count; i++) await fireEvent.press(screen.getByLabelText(/^Count a movement/));
    expect(screen.getByText(`${Math.min(count, 10)} of 10 movements`)).toBeOnTheScreen();
    expectNeutral();
    expect(screen.queryAllByText('10 movements counted')).toHaveLength(count >= 10 ? 1 : 0);
    expect(screen.queryAllByText(/^10 movements in /)).toHaveLength(count >= 10 ? 1 : 0);

    // After: the same toast for every count.
    mockSessions = [mockSession('new', new Date(), count)];
    await fireEvent.press(screen.getByText('Finish session'));
    expect(await screen.findByText(`Saved ${count} movements in 1 min`)).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByText('How it works')).toBeOnTheScreen());
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(ADVICE)).toHaveLength(1);
    expect(screen.queryByText(JUDGING)).toBeNull();
  });

  it('looks the same in the history', async () => {
    mockSessions = [mockSession('old', new Date(), count)];
    await wrap(<KickCounterScreen />);
    await screen.findByText(`${count} movements in 24 min`);
    expectNeutral();
  });
});

it('steps through weeks and months, stops at the current one, and says when a period is empty', async () => {
  mockSessions = [mockSession('a', new Date(), 14)];
  await wrap(<KicksPerDay sessions={mockSessions as never} pregnancyStart={new Date(Date.now() - 200 * 86400000)} />);
  expect(screen.getByLabelText(/^Kicks per day, .*14 movements$/)).toBeOnTheScreen();
  expect(screen.getByLabelText('Next week')).toBeDisabled();

  await fireEvent.press(screen.getByLabelText('Previous week'));
  expect(screen.getByText('No kick sessions this week')).toBeOnTheScreen();
  expect(screen.getByLabelText('Next week')).toBeEnabled();

  // Switching goes back to the current period.
  const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.Picker');
  await fireEvent(picker, 'selectionChange', 1);
  expect(screen.getByText(new Date().toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))).toBeOnTheScreen();
  expect(screen.getByLabelText('Next month')).toBeDisabled();
  expect(screen.getByText('Most in one day: 14 movements')).toBeOnTheScreen();
});

describe('Kicks per day', () => {
  const disabled = (label: string) => screen.getByLabelText(label).props.accessibilityState?.disabled === true;
  const back = (label: string) => fireEvent.press(screen.getByLabelText(label));

  it('Previous stops at the period the pregnancy starts in', async () => {
    const start = new Date();
    start.setDate(start.getDate() - 14);
    await wrap(<KicksPerDay sessions={[mockSession('a', new Date(), 5)] as never} pregnancyStart={start} />);
    expect(disabled('Previous week')).toBe(false);
    await back('Previous week');
    expect(disabled('Previous week')).toBe(false);
    await back('Previous week');
    expect(disabled('Previous week')).toBe(true);
  });

  it('but never hides a session logged earlier than that', async () => {
    const early = new Date();
    early.setDate(early.getDate() - 21);
    await wrap(<KicksPerDay sessions={[mockSession('a', early, 5)] as never} pregnancyStart={new Date()} />);
    for (let i = 0; i < 3; i++) await back('Previous week');
    expect(screen.queryByText(/No kick sessions/)).toBeNull();
    expect(disabled('Previous week')).toBe(true);
  });

  it("a month's labels sit outside the bars, with room for two digits", async () => {
    const now = new Date();
    await wrap(<KicksPerDay sessions={[mockSession('a', now, 5)] as never} />);
    const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.Picker');
    await fireEvent(picker, 'selectionChange', 1);
    for (const day of ['1', '8', '15', '22']) {
      expect(screen.getByText(day)).toHaveStyle({ position: 'absolute', width: 56 });
    }
  });
});
