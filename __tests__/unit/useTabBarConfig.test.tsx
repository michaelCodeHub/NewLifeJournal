/**
 * QA F-05: the bar hook. Plus-only: free and lapsed users get the defaults and
 * can't save; the stored choice is never cleared, so it returns on resubscribe.
 */
import { act, renderHook } from '@testing-library/react-native';
import { slotIds } from '../../constants/tabBar';
import { useTabBarConfig } from '../../hooks/useTabBarConfig';

const mockAuth: { current: any } = { current: null };
const mockSub: { isPremium: boolean } = { isPremium: true };
const mockSetTabBar = jest.fn(async (..._a: unknown[]) => {});

jest.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => mockAuth.current }));
jest.mock('../../context/SubscriptionContext', () => ({ useOptionalSubscription: () => mockSub }));
jest.mock('../../services/firebase/tabBarService', () => ({ setTabBar: (...a: unknown[]) => mockSetTabBar(...a) }));

/** A signed-in profile whose applyProfileChanges behaves like AuthContext's. */
function signedIn(tabBar?: Record<string, unknown>) {
  const auth: any = {
    user: { uid: 'u1' },
    userProfile: { tabBar },
    applyProfileChanges: jest.fn((patch: any) => {
      auth.userProfile = { ...auth.userProfile, ...patch };
    }),
  };
  mockAuth.current = auth;
  return auth;
}

const ids = (r: { current: ReturnType<typeof useTabBarConfig> }) => slotIds(r.current.slots);

beforeEach(() => {
  mockSub.isPremium = true;
  mockSetTabBar.mockClear();
});

it('Plus: shows the stored bar; setSlot swaps, updates at once and saves only that mode', async () => {
  const auth = signedIn({ pregnancy: ['symptoms', 'community'], baby: ['growth', 'health'] });
  const { result, rerender } = await renderHook(() => useTabBarConfig('pregnancy'));
  expect(ids(result)).toEqual(['symptoms', 'community']);
  expect(result.current.canCustomise).toBe(true);

  await act(() => result.current.setSlot(1, 'symptoms'));
  expect(auth.applyProfileChanges).toHaveBeenCalledWith({
    tabBar: { pregnancy: ['community', 'symptoms'], baby: ['growth', 'health'] },
  });
  expect(mockSetTabBar).toHaveBeenCalledWith('u1', 'pregnancy', ['community', 'symptoms']);
  await rerender({});
  expect(ids(result)).toEqual(['community', 'symptoms']);

  await act(() => result.current.reset());
  expect(mockSetTabBar).toHaveBeenLastCalledWith('u1', 'pregnancy', ['timeline', 'community']);
});

it('free: the defaults, nothing saved, the stored value untouched', async () => {
  mockSub.isPremium = false;
  const auth = signedIn({ pregnancy: ['symptoms', 'charts'] });
  const { result } = await renderHook(() => useTabBarConfig('pregnancy'));
  expect(ids(result)).toEqual(['timeline', 'community']);
  expect(result.current.canCustomise).toBe(false);
  await act(() => result.current.setSlot(0, 'visits'));
  await act(() => result.current.reset());
  expect(mockSetTabBar).not.toHaveBeenCalled();
  expect(auth.applyProfileChanges).not.toHaveBeenCalled();
  expect(auth.userProfile.tabBar).toEqual({ pregnancy: ['symptoms', 'charts'] });
});

it('lapsed, then resubscribed: defaults while lapsed, the saved bar comes back', async () => {
  signedIn({ baby: ['health', 'growth'] });
  const { result, rerender } = await renderHook(() => useTabBarConfig('baby'));
  expect(ids(result)).toEqual(['health', 'growth']);
  mockSub.isPremium = false;
  await rerender({});
  expect(ids(result)).toEqual(['timeline', 'community']);
  mockSub.isPremium = true;
  await rerender({});
  expect(ids(result)).toEqual(['health', 'growth']);
  expect(mockSetTabBar).not.toHaveBeenCalled();
});

it('a rejected save puts the old bar back and throws for the toast', async () => {
  const auth = signedIn({ pregnancy: ['symptoms', 'community'] });
  mockSetTabBar.mockRejectedValueOnce(new Error('permission-denied'));
  const { result } = await renderHook(() => useTabBarConfig('pregnancy'));
  await act(async () => {
    await expect(result.current.setSlot(0, 'visits')).rejects.toThrow('permission-denied');
  });
  expect(auth.userProfile.tabBar).toEqual({ pregnancy: ['symptoms', 'community'] });
});

it('signed out: defaults, no crash, no save', async () => {
  mockAuth.current = null;
  const { result } = await renderHook(() => useTabBarConfig('pregnancy'));
  expect(ids(result)).toEqual(['timeline', 'community']);
  await act(() => result.current.setSlot(0, 'visits'));
  expect(mockSetTabBar).not.toHaveBeenCalled();
});
