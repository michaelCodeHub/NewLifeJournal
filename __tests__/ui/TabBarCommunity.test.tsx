import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import TabBar from '../../components/TabBar';

/**
 * Five icon-only tabs: Home, Timeline, Community, Tools, Profile. Ask isn't in the bar
 * (it opens from the ✨ button at the top of every tab); its route still exists.
 */

const ROUTES = ['home', 'timeline', 'community', 'tools', 'chat', 'profile'];

it('shows five tabs in order, Community included and Ask left out', async () => {
  const state = { index: 0, routes: ROUTES.map((name) => ({ key: `${name}-k`, name })) };
  await render(
    <ThemeProvider>
      <TabBar {...({ state, emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab: jest.fn() } as unknown as React.ComponentProps<typeof TabBar>)} />
    </ThemeProvider>
  );
  const tabs = screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel);
  expect(tabs).toEqual(['Home', 'Timeline', 'Community', 'Tools', 'Profile']);
  // Icons only: names are spoken, not shown.
  expect(screen.queryByText('Home')).toBeNull();
});

it('both journals register the Community tab', () => {
  const fs = require('fs');
  for (const layout of ['app/(pregnancy)/(tabs)/_layout.tsx', 'app/baby/(tabs)/_layout.tsx']) {
    const src: string = fs.readFileSync(layout, 'utf8');
    expect(src).toMatch(/<Tabs\.Screen name="community"/);
  }
});

it('hides itself on Ask (a full-screen chat with its own back button)', async () => {
  const chat = ROUTES.indexOf('chat');
  const state = { index: chat, routes: ROUTES.map((name) => ({ key: `${name}-k`, name })) };
  await render(
    <ThemeProvider>
      <TabBar {...({ state, emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab: jest.fn() } as unknown as React.ComponentProps<typeof TabBar>)} />
    </ThemeProvider>
  );
  expect(screen.queryAllByRole('tab')).toHaveLength(0);
});

it('both journals go back to the previous tab', () => {
  const fs = require('fs');
  for (const layout of ['app/(pregnancy)/(tabs)/_layout.tsx', 'app/baby/(tabs)/_layout.tsx']) {
    expect(fs.readFileSync(layout, 'utf8')).toMatch(/backBehavior="history"/);
  }
});

// The signed-in person (null = no auth, like the other tests above).
let mockAuth: unknown = null;
jest.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => mockAuth }));

describe('Profile tab', () => {
  const renderBar = (index: number) =>
    render(
      <ThemeProvider>
        <TabBar
          {...({
            state: { index, routes: ROUTES.map((name) => ({ key: `${name}-k`, name })) },
            emitter: { emit: () => ({ defaultPrevented: false }) },
            navigateToTab: jest.fn(),
          } as unknown as React.ComponentProps<typeof TabBar>)}
        />
      </ThemeProvider>
    );
  const photos = () =>
    screen.container.queryAll((n: any) => JSON.stringify(n.props?.source ?? null).includes('https://example.com/me.jpg'));

  afterEach(() => {
    mockAuth = null;
  });

  it('shows your profile photo instead of the icon once you have one', async () => {
    mockAuth = { user: { uid: 'u1', photoURL: null }, userProfile: { picture: 'https://example.com/me.jpg' } };
    await renderBar(0);
    expect(photos().length).toBeGreaterThan(0);
  });

  it('keeps the icon when there is no photo', async () => {
    mockAuth = { user: { uid: 'u1', photoURL: null }, userProfile: {} };
    await renderBar(0);
    expect(photos()).toHaveLength(0);
    expect(screen.getByLabelText('Profile')).toBeOnTheScreen();
  });
});
