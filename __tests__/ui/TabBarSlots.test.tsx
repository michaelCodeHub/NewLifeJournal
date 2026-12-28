import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import TabBar from '../../components/TabBar';

/**
 * QA F-05: the bar draws Home · slot A · slot B · Ask · Tools from the person's
 * choice (Plus only). Pinned tools push their screen; an unpinned Journal /
 * Community lights up Tools.
 */

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
let mockAuth: any = null;
jest.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => mockAuth }));
const mockSub = { isPremium: true };
jest.mock('../../context/SubscriptionContext', () => ({ useOptionalSubscription: () => mockSub }));

const ROUTES = ['home', 'timeline', 'community', 'tools', 'chat', 'profile'];
const navigateToTab = jest.fn();

const renderBar = (current: string, mode: 'pregnancy' | 'baby' = 'pregnancy') =>
  render(
    <ThemeProvider>
      <TabBar
        {...({
          state: { index: ROUTES.indexOf(current), routes: ROUTES.map((name) => ({ key: `${name}-k`, name })) },
          emitter: { emit: () => ({ defaultPrevented: false }) },
          navigateToTab,
          mode,
        } as unknown as React.ComponentProps<typeof TabBar>)}
      />
    </ThemeProvider>
  );

const labels = () => screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel);
const selected = () => screen.getAllByRole('tab').filter((t) => t.props.accessibilityState?.selected).map((t) => t.props.accessibilityLabel);

beforeEach(() => {
  mockPush.mockClear();
  navigateToTab.mockClear();
  mockSub.isPremium = true;
  mockAuth = { user: { uid: 'u1' }, userProfile: { tabBar: { pregnancy: ['symptoms', 'charts'], baby: ['growth', 'health'] } } };
});

it('Plus: draws the chosen slots between Home and Ask, named like their Tools rows', async () => {
  await renderBar('home');
  expect(labels()).toEqual(['Home', 'Symptoms', 'Health charts', 'Ask', 'Tools']);
});

it('free (or lapsed): the default bar, whatever is saved', async () => {
  mockSub.isPremium = false;
  await renderBar('home');
  expect(labels()).toEqual(['Home', 'Journal', 'Community', 'Ask', 'Tools']);
});

it('no saved choice: the default bar', async () => {
  mockAuth = { user: { uid: 'u1' }, userProfile: {} };
  await renderBar('home');
  expect(labels()).toEqual(['Home', 'Journal', 'Community', 'Ask', 'Tools']);
});

it('a pinned tool pushes its screen, exactly as from Tools', async () => {
  await renderBar('community');
  await fireEvent.press(screen.getByLabelText('Symptoms'));
  expect(mockPush).toHaveBeenCalledWith('/(pregnancy)/symptoms');
  expect(navigateToTab).not.toHaveBeenCalled();
});

it('an unpinned Journal or Community selects Tools; tapping Tools goes to Tools', async () => {
  await renderBar('timeline');
  expect(selected()).toEqual(['Tools']);
  await fireEvent.press(screen.getByLabelText('Tools'));
  expect(navigateToTab).toHaveBeenCalledWith('tools-k');
});

it('a pinned Journal is selected while open', async () => {
  mockAuth.userProfile.tabBar.pregnancy = ['community', 'timeline'];
  await renderBar('timeline');
  expect(labels()).toEqual(['Home', 'Community', 'Journal', 'Ask', 'Tools']);
  expect(selected()).toEqual(['Journal']);
});

it('baby mode uses the baby config and baby paths', async () => {
  await renderBar('home', 'baby');
  expect(labels()).toEqual(['Home', 'Growth', 'Health & vaccines', 'Ask', 'Tools']);
  await fireEvent.press(screen.getByLabelText('Health & vaccines'));
  expect(mockPush).toHaveBeenCalledWith('/baby/health');
});

it.each(['chat', 'profile'])('hides itself on %s, which has its own back button', async (route) => {
  await renderBar(route);
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
});

it('the round plus is a button beside the tabs, not a tab', async () => {
  await renderBar('home');
  expect(screen.getByRole('button', { name: 'Add to your journal' })).toBeOnTheScreen();
});
