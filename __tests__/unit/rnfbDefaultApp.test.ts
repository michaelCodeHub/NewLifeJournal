/**
 * "No Firebase App '[DEFAULT]' has been created" on launch: a build without
 * google-services.json / GoogleService-Info.plist links the native module but
 * has no default app. Monitoring must then switch itself off instead of
 * calling analytics()/crashlytics() and throwing.
 */
import { NativeModules } from 'react-native';

const original = (NativeModules as Record<string, unknown>).RNFBAppModule;
afterEach(() => {
  (NativeModules as Record<string, unknown>).RNFBAppModule = original;
});

function availableWith(appModule: unknown): boolean {
  (NativeModules as Record<string, unknown>).RNFBAppModule = appModule;
  let result = false;
  jest.isolateModules(() => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    result = require('../../services/monitoring/nativeModules').isNativeMonitoringAvailable();
    warn.mockRestore();
  });
  return result;
}

it('is on when the build has the default Firebase app', () => {
  expect(availableWith({ NATIVE_FIREBASE_APPS: [{ appConfig: { name: '[DEFAULT]' }, options: {} }] })).toBe(true);
});

it('reads the apps from getConstants() too (new architecture interop)', () => {
  expect(availableWith({ getConstants: () => ({ NATIVE_FIREBASE_APPS: [{ appConfig: { name: '[DEFAULT]' } }] }) })).toBe(true);
});

it('is off when the module is linked but the build had no Firebase config file', () => {
  expect(availableWith({ NATIVE_FIREBASE_APPS: [] })).toBe(false);
  expect(availableWith({})).toBe(false);
});

it('is off when the module is not linked at all', () => {
  expect(availableWith(undefined)).toBe(false);
});
