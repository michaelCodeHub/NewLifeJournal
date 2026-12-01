import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import TabBar from '../../components/TabBar';

/** Community is in the bottom bar (testing list), between Timeline and Tools, in both journals. */

const ROUTES = ['home', 'timeline', 'community', 'tools', 'chat', 'profile'];

it('shows Community as a tab, in order', async () => {
  const state = { index: 0, routes: ROUTES.map((name) => ({ key: `${name}-k`, name })) };
  await render(
    <ThemeProvider>
      <TabBar {...({ state, emitter: { emit: () => ({ defaultPrevented: false }) }, navigateToTab: jest.fn() } as unknown as React.ComponentProps<typeof TabBar>)} />
    </ThemeProvider>
  );
  const tabs = screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel);
  expect(tabs).toEqual(['Home', 'Timeline', 'Community', 'Tools', 'Ask', 'You']);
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
