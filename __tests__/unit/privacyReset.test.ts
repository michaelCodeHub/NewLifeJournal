/**
 * Privacy review: signing out or deleting the account forgets every choice
 * (the next person on the device starts with nothing shared) and switches the
 * native SDKs off immediately.
 */
import { getConsent, setConsent } from '../../services/monitoring/consent';
import { resetPrivacyChoices } from '../../services/monitoring/privacy';

it('forgets analytics, crash-report and AI consent', async () => {
  await setConsent({ analytics: true, crashReports: true, ai: true });
  await resetPrivacyChoices();
  expect(getConsent()).toEqual({ analytics: false, crashReports: false, ai: false });
});

it('turns native collection off straight away', async () => {
  const analyticsOff = jest.fn(() => Promise.resolve());
  const crashOff = jest.fn(() => Promise.resolve());
  const perfOff = jest.fn(() => Promise.resolve());
  let reset!: () => Promise<void>;
  jest.isolateModules(() => {
    jest.doMock('../../services/monitoring/nativeModules', () => ({
      isNativeMonitoringAvailable: () => true,
      loadAnalytics: () => () => ({ setAnalyticsCollectionEnabled: analyticsOff, setConsent: jest.fn(() => Promise.resolve()) }),
      loadCrashlytics: () => () => ({ setCrashlyticsCollectionEnabled: crashOff }),
      loadPerf: () => () => ({ setPerformanceCollectionEnabled: perfOff }),
    }));
    reset = require('../../services/monitoring/privacy').resetPrivacyChoices;
  });
  await reset();
  expect(analyticsOff).toHaveBeenCalledWith(false);
  expect(crashOff).toHaveBeenCalledWith(false);
  expect(perfOff).toHaveBeenCalledWith(false);
});
