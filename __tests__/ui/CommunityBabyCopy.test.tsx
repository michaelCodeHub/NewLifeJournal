import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { ThemeProvider } from '../../context/ThemeContext';
import CommunityScreen from '../../components/community/CommunityScreen';
import CommentsScreen from '../../app/(pregnancy)/comments/[postId]';
import { AccountSections } from '../../components/profile/ProfileParts';
import { AI_JOURNAL_SUBTITLE } from '../../lib/aiConsentCopy';

/**
 * QA F-13: in the baby journal, Community and the AI-journal privacy toggle
 * don't talk about pregnancy: no "expecting parents", no pregnancy-week sample
 * posts, no "this week", no week tag on new posts.
 */

let mockMode: 'pregnancy' | 'baby' = 'baby';
let mockPremium = false;

jest.mock('../../services/monitoring/analytics', () => ({ trackEvent: jest.fn(), applyAnalyticsConsent: jest.fn() }));
jest.mock('../../services/monitoring/firebaseInit', () => ({ applyCrashConsent: jest.fn() }));
jest.mock('../../services/monitoring/consent', () => ({
  useConsent: () => ({ analytics: false, crashReports: false, ai: true, loaded: true }),
  getConsent: () => ({ analytics: false, crashReports: false, ai: true }),
  setConsent: jest.fn(),
}));
jest.mock('../../hooks/useIsModerator', () => ({ useIsModerator: () => false }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'me', displayName: 'Me', photoURL: null },
    userProfile: { name: 'Me', currentMode: mockMode },
    signOut: jest.fn(),
  }),
  useOptionalAuth: () => null,
}));
jest.mock('../../context/SubscriptionContext', () => ({
  useSubscription: () => ({ isPremium: mockPremium }),
  useOptionalSubscription: () => ({ isPremium: mockPremium }),
}));
// A completed pregnancy is still loaded in baby mode; its week must not leak into Community.
jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: () => ({ pregnancy: { id: 'p1' }, pregnancies: [], getCurrentWeek: () => 30 }),
}));
jest.mock('../../services/firebase/communityService', () => ({
  ...jest.requireActual('../../services/firebase/communityService'),
  subscribeToPosts: jest.fn((cb: (p: unknown[]) => void) => {
    cb([]);
    return () => {};
  }),
  subscribeToRecentComments: jest.fn(() => () => {}),
  subscribeToPost: jest.fn(() => () => {}),
  subscribeToBlockedUsers: jest.fn(() => () => {}),
  getUserLikedPosts: jest.fn(async () => new Set()),
}));

const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);
// The sample posts are decorative and hidden from screen readers.
const HIDDEN = { includeHiddenElements: true } as const;

beforeEach(() => {
  mockMode = 'baby';
  mockPremium = false;
  (useLocalSearchParams as jest.Mock).mockReturnValue({ postId: 'p-1' });
});

describe('Community Plus preview', () => {
  it('baby mode: "other parents" and baby-age sample posts, no pregnancy weeks', async () => {
    await wrap(<CommunityScreen />);
    expect(screen.getByText('Plus lets you post updates and comment with other parents.')).toBeOnTheScreen();
    expect(screen.getByText('3 months', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByText(/expecting/)).toBeNull();
    expect(screen.queryByText(/^Week \d+/, HIDDEN)).toBeNull();
  });

  it('pregnancy mode keeps the expecting-parents copy and week samples', async () => {
    mockMode = 'pregnancy';
    await wrap(<CommunityScreen />);
    expect(screen.getByText('Post updates and comment with other expecting parents with Plus.')).toBeOnTheScreen();
    expect(screen.getByText('Week 24', HIDDEN)).toBeOnTheScreen();
  });

  it("a post's comments page uses the same mode-aware copy", async () => {
    await wrap(<CommentsScreen />);
    expect(screen.getByText('Plus lets you post updates and comment with other parents.')).toBeOnTheScreen();
    expect(screen.queryByText(/expecting/)).toBeNull();
  });
});

describe('Community feed (Plus)', () => {
  beforeEach(() => {
    mockPremium = true;
  });

  it('baby mode: the empty state has no "this week" and new posts get no week tag', async () => {
    await wrap(<CommunityScreen />);
    expect(screen.getByText('Ask a question or share how things are going — other parents are here to help.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Write a post'));
    expect(screen.getByLabelText('Post text')).toBeOnTheScreen();
    expect(screen.queryByText(/Tag week/)).toBeNull();
  });

  it('pregnancy mode still offers the week tag', async () => {
    mockMode = 'pregnancy';
    await wrap(<CommunityScreen />);
    expect(screen.getByText(/how this week is going/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Write a post'));
    expect(screen.getByText('Tag week 30')).toBeOnTheScreen();
  });
});

describe('AI-journal privacy toggle', () => {
  it("baby mode names what Ask reads about the baby", async () => {
    await wrap(<AccountSections />);
    expect(screen.getByText(AI_JOURNAL_SUBTITLE.baby)).toBeOnTheScreen();
    expect(screen.queryByText(/week, symptoms and visits/)).toBeNull();
  });

  it('pregnancy mode keeps week, symptoms and visits', async () => {
    mockMode = 'pregnancy';
    await wrap(<AccountSections />);
    expect(screen.getByText(AI_JOURNAL_SUBTITLE.pregnancy)).toBeOnTheScreen();
  });
});
