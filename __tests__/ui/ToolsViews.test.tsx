import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import { ViewsSection } from '../../components/tools/ViewsSection';

/** QA F-05 §5: Tools → Views lists Timeline / Community whenever they're off the bar. */

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ navigate: mockNavigate, push: jest.fn() }) }));
let mockAuth: any = null;
jest.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => mockAuth }));
const mockSub = { isPremium: true };
jest.mock('../../context/SubscriptionContext', () => ({ useOptionalSubscription: () => mockSub }));

const show = (mode: 'pregnancy' | 'baby') =>
  render(
    <ThemeProvider>
      <ViewsSection mode={mode} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockNavigate.mockClear();
  mockSub.isPremium = true;
});

it('nothing on the default bar', async () => {
  mockAuth = { user: { uid: 'u1' }, userProfile: {} };
  await show('pregnancy');
  expect(screen.queryByText('Views')).toBeNull();
});

it('lists an unpinned Timeline and opens its tab', async () => {
  mockAuth = { user: { uid: 'u1' }, userProfile: { tabBar: { pregnancy: ['symptoms', 'community'] } } };
  await show('pregnancy');
  expect(screen.getByText('Views')).toBeOnTheScreen();
  expect(screen.queryByText('Community')).toBeNull();
  await fireEvent.press(screen.getByText('Timeline'));
  expect(mockNavigate).toHaveBeenCalledWith('/(pregnancy)/(tabs)/timeline');
});

it('baby mode: both views when both are unpinned, baby paths', async () => {
  mockAuth = { user: { uid: 'u1' }, userProfile: { tabBar: { baby: ['growth', 'health'] } } };
  await show('baby');
  expect(screen.getByText('Timeline')).toBeOnTheScreen();
  await fireEvent.press(screen.getByText('Community'));
  expect(mockNavigate).toHaveBeenCalledWith('/baby/(tabs)/community');
});

it('lapsed Plus: back on the default bar, so no Views', async () => {
  mockSub.isPremium = false;
  mockAuth = { user: { uid: 'u1' }, userProfile: { tabBar: { pregnancy: ['symptoms', 'visits'] } } };
  await show('pregnancy');
  expect(screen.queryByText('Views')).toBeNull();
});

it('both Tools screens show the section first', () => {
  const fs = require('fs');
  for (const [file, mode] of [['app/(pregnancy)/(tabs)/tools.tsx', 'pregnancy'], ['app/baby/(tabs)/tools.tsx', 'baby']]) {
    const src: string = fs.readFileSync(file, 'utf8');
    expect(src).toMatch(new RegExp(`<Screen header=\\{\\{ title: 'Tools'[^\\n]*\\n\\s*<ViewsSection mode="${mode}" />`));
  }
});
