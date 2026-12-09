import React from 'react';
import { Platform } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import PaywallScreen from '../../app/(pregnancy)/paywall';

/**
 * QA F-08 / F-08b: web can't sell subscriptions. The web paywall shows the
 * features and "available in the app", with no purchase or restore buttons and
 * no store-charge terms. iOS / Android are unchanged.
 */

jest.mock('../../context/SubscriptionContext', () => ({
  useSubscription: () => ({ isPremium: false, offerings: null, purchase: jest.fn(), restore: jest.fn() }),
}));

const renderOn = async (os: 'web' | 'ios') => {
  const r = jest.replaceProperty(Platform, 'OS', os);
  try {
    await render(
      <ThemeProvider>
        <PaywallScreen />
      </ThemeProvider>
    );
  } finally {
    r.restore();
  }
};

it('web: features and "available in the app", nothing to buy or restore, no store terms', async () => {
  await renderOn('web');
  expect(screen.getByText('Compare plans')).toBeOnTheScreen();
  expect(screen.getByText('Subscriptions are available in the Bloom & Bump app for iPhone and Android.')).toBeOnTheScreen();
  expect(screen.queryByText('Plans unavailable')).toBeNull();
  expect(screen.queryByText('Restore purchases')).toBeNull();
  expect(screen.queryByText(/Payment is charged/)).toBeNull();
  // The legal links stay on every platform (F-06b).
  expect(screen.getByText(/See our Terms and Privacy Policy\./)).toBeOnTheScreen();
  expect(screen.queryByText(/RevenueCat|MONETIZATION/)).toBeNull();
  expect(screen.getByLabelText('Close')).toBeOnTheScreen();
});

it('iOS keeps the purchase footer and the store terms', async () => {
  await renderOn('ios');
  expect(screen.getByText('Plans unavailable')).toBeOnTheScreen();
  expect(screen.getByText('Restore purchases')).toBeOnTheScreen();
  expect(screen.getByText(/Payment is charged to your Apple ID/)).toBeOnTheScreen();
  expect(screen.getByText(/settings\. See our Terms and Privacy Policy\./)).toBeOnTheScreen();
});
