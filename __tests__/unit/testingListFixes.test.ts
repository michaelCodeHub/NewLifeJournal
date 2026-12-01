/**
 * Fixes from the app testing list that are plain logic: amount validation,
 * where a tapped reminder goes, and analytics never throwing into the app.
 */
import { isInvalidAmount, MAX_FEED_ML } from '../../lib/baby';
import { routeForNotification } from '../../lib/notificationRoute';

describe('optional amounts (bottle volume, growth)', () => {
  it('flags typed values that are not a positive number', () => {
    expect(isInvalidAmount('-30')).toBe(true);
    expect(isInvalidAmount('0')).toBe(true);
    expect(isInvalidAmount('abc')).toBe(true);
  });

  it('accepts a real amount and an intentionally empty field', () => {
    expect(isInvalidAmount('120')).toBe(false);
    expect(isInvalidAmount('4,5')).toBe(false);
    expect(isInvalidAmount('')).toBe(false);
    expect(isInvalidAmount('   ')).toBe(false);
  });

  it('has a sensible upper limit for one feed', () => {
    expect(MAX_FEED_ML).toBeGreaterThanOrEqual(300);
  });
});

describe('tapping a reminder', () => {
  it('opens the kick counter for the kick-count reminder', () => {
    expect(routeForNotification({ type: 'kick' }, 'pregnancy')).toBe('/(pregnancy)/kickcounter');
  });

  it('opens visits for a visit reminder and Home for a new week', () => {
    expect(routeForNotification({ type: 'visit', visitId: 'v1' }, 'pregnancy')).toBe('/(pregnancy)/visits');
    expect(routeForNotification({ type: 'milestone', week: 21 }, 'pregnancy')).toBe('/(pregnancy)/(tabs)/home');
  });

  it('does nothing for unknown reminders or outside the pregnancy journal', () => {
    expect(routeForNotification({ type: 'other' }, 'pregnancy')).toBeNull();
    expect(routeForNotification(undefined, 'pregnancy')).toBeNull();
    expect(routeForNotification({ type: 'kick' }, 'baby')).toBeNull();
    expect(routeForNotification({ type: 'kick' }, null)).toBeNull();
  });
});

describe('"Share anonymous usage" never throws', () => {
  it('swallows a native error such as "No Firebase App [DEFAULT]"', () => {
    jest.isolateModules(() => {
      jest.doMock('../../services/monitoring/nativeModules', () => ({
        isNativeMonitoringAvailable: () => true,
        loadAnalytics: () => () => {
          throw new Error("No Firebase App '[DEFAULT]' has been created - call firebase.initializeApp()");
        },
      }));
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      const { applyAnalyticsConsent, trackEvent } = require('../../services/monitoring/analytics');
      const { setConsent } = require('../../services/monitoring/consent');
      setConsent({ analytics: true });
      expect(() => applyAnalyticsConsent(true)).not.toThrow();
      expect(() => trackEvent('settings_changed')).not.toThrow();
      expect(warn).toHaveBeenCalled();
      warn.mockRestore();
    });
  });
});
