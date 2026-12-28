import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SPACE, ThemeProvider } from '../../context/ThemeContext';
import BottomBarScreen, { GATE_COPY } from '../../app/(pregnancy)/bottombar';
import { AccountSections } from '../../components/profile/ProfileParts';
import { SAMPLE_A11Y_LABEL } from '../../components/PremiumGate';

/**
 * QA F-05 §4: Profile → Bottom bar. Plus users pick the two middle tabs for the
 * current journal (picking the other slot's item swaps them) and can reset;
 * free users see the row with a Plus tag and a faded sample behind "See Plus".
 */

let mockMode: 'pregnancy' | 'baby' = 'pregnancy';
let mockPremium = true;
let mockProfile: any;
const mockPush = jest.fn();
const mockSetTabBar = jest.fn(async (..._a: unknown[]) => {});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useSegments: () => ['(pregnancy)', 'bottombar'],
}));
jest.mock('../../services/firebase/tabBarService', () => ({ setTabBar: (...a: unknown[]) => mockSetTabBar(...a) }));
jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn(), applyAnalyticsConsent: jest.fn() }));
jest.mock('../../services/monitoring/firebaseInit', () => ({ applyCrashConsent: jest.fn() }));
jest.mock('../../services/monitoring/consent', () => ({
  useConsent: () => ({ analytics: false, crashReports: false, ai: true, loaded: true }),
  setConsent: jest.fn(),
}));
jest.mock('../../hooks/useIsModerator', () => ({ useIsModerator: () => false }));
jest.mock('../../context/AuthContext', () => {
  const auth = () => ({
    user: { uid: 'me', displayName: 'Me', photoURL: null },
    userProfile: { ...mockProfile, currentMode: mockMode },
    signOut: jest.fn(),
    applyProfileChanges: (patch: any) => {
      mockProfile = { ...mockProfile, ...patch };
    },
  });
  return { useAuth: auth, useOptionalAuth: auth };
});
jest.mock('../../context/SubscriptionContext', () => ({
  useSubscription: () => ({ isPremium: mockPremium }),
  useOptionalSubscription: () => ({ isPremium: mockPremium }),
}));

const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);
/** A row by the start of its screen-reader label ("Second tab, Symptoms"). */
const row = (title: string) => screen.getByLabelText(new RegExp(`^${title}`));

beforeEach(() => {
  mockMode = 'pregnancy';
  mockPremium = true;
  mockProfile = { name: 'Me', tabBar: { pregnancy: ['symptoms', 'community'], baby: ['growth', 'health'] } };
  mockSetTabBar.mockClear();
  mockPush.mockClear();
});

describe('Plus', () => {
  it('shows the current journal and its two tabs', async () => {
    await wrap(<BottomBarScreen />);
    expect(screen.getByText('For your pregnancy journal')).toBeOnTheScreen();
    expect(screen.getByLabelText('Second tab, Symptoms')).toBeOnTheScreen();
    expect(screen.getByLabelText('Third tab, Community')).toBeOnTheScreen();
  });

  it('picking a tool for a slot saves it for this journal only', async () => {
    await wrap(<BottomBarScreen />);
    await fireEvent.press(row('Second tab'));
    await fireEvent.press(screen.getByText('Kick counter'));
    await waitFor(() => expect(mockSetTabBar).toHaveBeenCalledWith('me', 'pregnancy', ['kickcounter', 'community']));
  });

  it("picking the other slot's item swaps the two", async () => {
    await wrap(<BottomBarScreen />);
    await fireEvent.press(row('Third tab'));
    await fireEvent.press(screen.getAllByText('Symptoms').at(-1)!);
    await waitFor(() => expect(mockSetTabBar).toHaveBeenCalledWith('me', 'pregnancy', ['community', 'symptoms']));
  });

  it('reset asks first, then restores Timeline and Community', async () => {
    await wrap(<BottomBarScreen />);
    await fireEvent.press(row('Reset to default'));
    expect(mockSetTabBar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Reset'));
    await waitFor(() => expect(mockSetTabBar).toHaveBeenCalledWith('me', 'pregnancy', ['timeline', 'community']));
  });

  it('reset on the default bar asks nothing and saves nothing (QA F-05 nit)', async () => {
    mockProfile = { name: 'Me', tabBar: { pregnancy: ['timeline', 'community'] } };
    await wrap(<BottomBarScreen />);
    expect(screen.getByText('Already the default')).toBeOnTheScreen();
    await fireEvent.press(row('Reset to default'));
    expect(screen.queryByText('Reset the bottom bar?')).toBeNull();
    expect(mockSetTabBar).not.toHaveBeenCalled();
  });

  it('baby journal: baby tools only', async () => {
    mockMode = 'baby';
    await wrap(<BottomBarScreen />);
    expect(screen.getByText('For your baby journal')).toBeOnTheScreen();
    await fireEvent.press(row('Second tab'));
    expect(screen.getAllByText('Health & vaccines').length).toBeGreaterThan(0);
    expect(screen.queryByText('Kick counter')).toBeNull();
  });
});

describe('free (or lapsed)', () => {
  beforeEach(() => {
    mockPremium = false;
  });

  it('the screen is the Plus preview: Sample pill and See Plus, nothing to change', async () => {
    await wrap(<BottomBarScreen />);
    expect(screen.getByText('See Zamevi Plus')).toBeOnTheScreen();
    expect(screen.getByLabelText(SAMPLE_A11Y_LABEL)).toBeOnTheScreen();
    expect(screen.queryByText('Second tab')).toBeNull();
    expect(screen.queryByText('Reset to default')).toBeNull();
    expect(mockSetTabBar).not.toHaveBeenCalled();
  });

  it('the pitch gives examples from the journal you are in', async () => {
    await wrap(<BottomBarScreen />);
    expect(screen.getByText(GATE_COPY.pregnancy)).toBeOnTheScreen();
    expect(GATE_COPY.pregnancy).toContain('like Symptoms or the kick counter');
    await screen.unmount();
    mockMode = 'baby';
    await wrap(<BottomBarScreen />);
    expect(screen.getByText(GATE_COPY.baby)).toBeOnTheScreen();
    expect(GATE_COPY.baby).toContain('like Growth or Health & vaccines');
    // The faded sample shows baby tools, not pregnancy ones.
    expect(screen.getAllByText('Growth', { includeHiddenElements: true }).length).toBeGreaterThan(0);
    expect(screen.queryByText('Kick counter', { includeHiddenElements: true })).toBeNull();
  });

  it("the sample bar sits below the Sample pill, so the pill doesn't cover the third tab (QA F-05 nit)", async () => {
    await wrap(<BottomBarScreen />);
    const pad = StyleSheet.flatten(screen.getByTestId('tabbar-sample', { includeHiddenElements: true }).props.style).paddingTop as number;
    // Pill: top SPACE.sm + ~22pt tall; the bar's icons start below that.
    expect(pad).toBeGreaterThanOrEqual(SPACE.sm + 22);
  });

  it('the saved choice is untouched while locked', async () => {
    await wrap(<BottomBarScreen />);
    expect(mockProfile.tabBar).toEqual({ pregnancy: ['symptoms', 'community'], baby: ['growth', 'health'] });
  });
});

describe('Profile → Bottom bar row', () => {
  it('free: shows the Plus tag and opens the screen', async () => {
    mockPremium = false;
    await wrap(<AccountSections />);
    expect(screen.getByText('Bottom bar')).toBeOnTheScreen();
    expect(screen.getByText('Plus')).toBeOnTheScreen();
    expect(screen.getByLabelText('Bottom bar, Plus, Choose your second and third tabs')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Bottom bar'));
    expect(mockPush).toHaveBeenCalledWith('/(pregnancy)/bottombar');
  });

  it('Plus: no tag', async () => {
    await wrap(<AccountSections />);
    expect(screen.getByText('Bottom bar')).toBeOnTheScreen();
    expect(screen.queryByText('Plus')).toBeNull();
  });
});
