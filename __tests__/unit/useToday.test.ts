import { AppState, AppStateStatus } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useToday } from '../../hooks/useToday';

let onAppState: (s: AppStateStatus) => void;
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 29, 23, 59, 30));
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, cb) => {
    onAppState = cb as typeof onAppState;
    return { remove: jest.fn() } as never;
  });
});
afterEach(() => jest.useRealTimers());

it('moves to the new day at midnight while the app stays open, night after night', async () => {
  const { result } = await renderHook(() => useToday());
  expect(result.current).toEqual(new Date(2026, 11, 29));
  await act(async () => jest.advanceTimersByTime(31_000));
  expect(result.current).toEqual(new Date(2026, 11, 30));
  await act(async () => jest.advanceTimersByTime(24 * 3600_000));
  expect(result.current).toEqual(new Date(2026, 11, 31));
});

it('catches up when the app comes back on another day', async () => {
  const { result } = await renderHook(() => useToday());
  jest.setSystemTime(new Date(2027, 0, 4, 8)); // timers don't run while the app is suspended
  await act(async () => onAppState('active'));
  expect(result.current).toEqual(new Date(2027, 0, 4));
});
