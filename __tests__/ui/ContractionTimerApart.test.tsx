import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, waitFor } from '@testing-library/react-native';
import { Timestamp } from 'firebase/firestore';
import ContractionTimerScreen from '../../app/(pregnancy)/contractiontimer';
import { ThemeProvider } from '../../context/ThemeContext';

/**
 * QA F-02: the screen shows "apart" start to start (matching the 5-1-1 alert and
 * the shared summary), labels the end→start gap "rest", and reads old saved
 * sessions (which stored end→start) by deriving spacing from start times.
 */

const MIN = 60 * 1000;
const ts = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) });
// The global firestore mock has no fromMillis; the screen rebuilds contractions with it.
(Timestamp as unknown as { fromMillis: (ms: number) => unknown }).fromMillis = ts;

let mockSessions: unknown[] = [];
jest.mock('../../services/firebase/contractionService', () => {
  const actual = jest.requireActual('../../services/firebase/contractionService');
  return {
    ...actual,
    saveContractionSession: jest.fn(async () => 'id'),
    deleteContractionSession: jest.fn(async () => {}),
    subscribeToContractionSessions: jest.fn((_u: string, _p: string, cb: (s: unknown[]) => void) => {
      cb(mockSessions);
      return () => {};
    }),
  };
});
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({ pregnancy: { id: 'p1' }, loading: false, getCurrentWeek: () => 39 }),
}));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));

const renderScreen = () =>
  render(
    <ThemeProvider>
      <ContractionTimerScreen />
    </ThemeProvider>
  );

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSessions = [];
});

it('a running session shows start-to-start "apart" and a separate "rest"', async () => {
  const t0 = Date.now() - 20 * MIN;
  // 60 s contractions starting every 5 minutes: 5m apart, 4m rest.
  await AsyncStorage.setItem(
    'contractions:live:u1:p1',
    JSON.stringify({
      sessionStart: t0,
      activeStart: null,
      items: [0, 5, 10].map((m) => ({ s: t0 + m * MIN, e: t0 + m * MIN + MIN })),
    })
  );
  await renderScreen();
  await waitFor(() => expect(screen.getByText('3 contractions this session')).toBeOnTheScreen());
  expect(screen.getAllByText(/· 5m apart · 4m rest/)).toHaveLength(2);
  expect(screen.queryByText(/after previous/)).toBeNull();
  expect(screen.getByText('Avg apart')).toBeOnTheScreen();
  expect(screen.getByText('5m')).toBeOnTheScreen(); // Avg apart, start to start (not 4m)
});

it('history derives spacing from start times, so old end→start sessions read correctly', async () => {
  mockSessions = [
    {
      id: 's1',
      date: ts(0),
      week: 39,
      durationMinutes: 12,
      averageDurationSeconds: 60,
      averageIntervalSeconds: 240, // stored end→start by the old screen
      contractions: [0, 5, 10].map((m) => ({ startTime: ts(m * MIN), endTime: ts(m * MIN + MIN), durationSeconds: 60 })),
    },
  ];
  await renderScreen();
  await waitFor(() => expect(screen.getByText(/avg 1m, 5m apart/)).toBeOnTheScreen());
  expect(screen.queryByText(/4m apart/)).toBeNull();
});
