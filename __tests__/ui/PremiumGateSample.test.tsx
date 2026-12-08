import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import PremiumGate, { SAMPLE_A11Y_LABEL } from '../../components/PremiumGate';
import type { PremiumPreviewKind } from '../../components/PremiumPreview';

/**
 * QA F-19: the faded preview above a Plus upsell looked like the person's own
 * data. Every preview now carries a visible "Sample" pill that screen readers
 * announce as "Sample preview. Available with Plus", while the faded sample
 * itself stays hidden from them.
 */

let mockPremium = false;
jest.mock('../../context/SubscriptionContext', () => ({
  useSubscription: () => ({ isPremium: mockPremium }),
}));

const gate = (preview?: PremiumPreviewKind) =>
  render(
    <ThemeProvider>
      <PremiumGate title="Community" description="Join the conversation." preview={preview}>
        {null}
      </PremiumGate>
    </ThemeProvider>
  );

beforeEach(() => {
  mockPremium = false;
});

it.each<PremiumPreviewKind>(['charts', 'birthplan', 'export', 'community', 'communityBaby', 'sharetimeline', 'tabBar', 'tabBarBaby'])(
  '%s preview: a visible Sample pill that VoiceOver reads',
  async (kind) => {
    await gate(kind);
    expect(screen.getByText('Sample')).toBeOnTheScreen();
    expect(screen.getByLabelText(SAMPLE_A11Y_LABEL)).toBeOnTheScreen();
    expect(screen.getByLabelText(SAMPLE_A11Y_LABEL)).toHaveProp('accessible', true);
  }
);

it('the faded sample stays hidden from screen readers', async () => {
  await gate('communityBaby');
  expect(screen.queryByText(/Contact naps/)).toBeNull();
  expect(screen.getByText(/Contact naps/, { includeHiddenElements: true })).toBeTruthy();
});

it('no preview, no pill', async () => {
  await gate();
  expect(screen.queryByText('Sample')).toBeNull();
});

it('Plus members see the feature, not the gate', async () => {
  mockPremium = true;
  await gate('charts');
  expect(screen.queryByText('Sample')).toBeNull();
  expect(screen.queryByLabelText(SAMPLE_A11Y_LABEL)).toBeNull();
});

it('the pill is centred over the preview (F-19b: the kit Pill pins itself left)', async () => {
  await gate('charts');
  const box = screen.getByTestId('sample-pill');
  expect(StyleSheet.flatten(box.props.style)).toMatchObject({ alignSelf: 'center' });
  expect(box).toHaveProp('accessibilityRole', 'text');
});

it('web: the pill has a real role, so screen readers announce its label (F-19b)', async () => {
  const r = jest.replaceProperty(Platform, 'OS', 'web');
  try {
    await gate('charts');
    const box = screen.getByLabelText(SAMPLE_A11Y_LABEL);
    expect(box).toHaveProp('role', 'img');
  } finally {
    r.restore();
  }
});
