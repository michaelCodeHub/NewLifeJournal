/** App Check setup (config/appCheck.ts): which provider each platform gets, and that it never throws. */

const mockInitJs = jest.fn();
jest.mock('firebase/app-check', () => ({
  initializeAppCheck: (...a: unknown[]) => mockInitJs(...a),
  CustomProvider: function (this: any, mockOpts: unknown) {
    this.opts = mockOpts;
  },
  ReCaptchaEnterpriseProvider: function (this: any, mockKey: string) {
    this.siteKey = mockKey;
  },
}));

const mockConfigure = jest.fn();
const mockRnfbInit = jest.fn(async () => ({ instance: true }));
const mockRnfbGetToken = jest.fn();
let mockNative: unknown = null;
jest.mock('../../services/monitoring/nativeModules', () => ({
  loadAppCheck: () => mockNative,
  loadFirebaseApp: () => (mockNative ? { app: () => ({ name: '[DEFAULT]' }) } : null),
}));

const mockPlatform = { OS: 'ios' };
jest.mock('react-native', () => ({
  get Platform() {
    return mockPlatform;
  },
}));

import { setUpAppCheck, tokenExpiry } from '../../config/appCheck';

const app = {} as any;
const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;

beforeEach(() => {
  jest.clearAllMocks();
  mockPlatform.OS = 'ios';
  mockNative = {
    ReactNativeFirebaseAppCheckProvider: class {
      configure = mockConfigure;
    },
    initializeAppCheck: mockRnfbInit,
    getToken: mockRnfbGetToken,
  };
  delete process.env.EXPO_PUBLIC_USE_EMULATOR;
  delete process.env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
  (global as any).__DEV__ = false;
});
afterAll(() => ((global as any).__DEV__ = true));

it('release builds use App Attest (iOS) and Play Integrity (Android)', () => {
  expect(setUpAppCheck(app)).toBe('native');
  expect(mockConfigure).toHaveBeenCalledWith({
    android: { provider: 'playIntegrity', debugToken: undefined },
    apple: { provider: 'appAttestWithDeviceCheckFallback', debugToken: undefined },
  });
  expect(mockInitJs).toHaveBeenCalledWith(app, expect.objectContaining({ isTokenAutoRefreshEnabled: true }));
});

it('release builds never ship a debug token', () => {
  process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN = 'leak';
  setUpAppCheck(app);
  expect(JSON.stringify(mockConfigure.mock.calls)).not.toContain('leak');
  delete process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN;
});

it('dev builds use the debug provider', () => {
  (global as any).__DEV__ = true;
  setUpAppCheck(app);
  expect(mockConfigure.mock.calls[0][0].android.provider).toBe('debug');
  expect(mockConfigure.mock.calls[0][0].apple.provider).toBe('debug');
});

it('hands the native token to the JS SDK, with its expiry', async () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  mockRnfbGetToken.mockResolvedValue({ token: jwt({ exp }) });
  setUpAppCheck(app);
  const provider = mockInitJs.mock.calls[0][1].provider;
  await expect(provider.opts.getToken()).resolves.toEqual({ token: jwt({ exp }), expireTimeMillis: exp * 1000 });
  expect(mockRnfbGetToken).toHaveBeenCalledWith({ instance: true });
});

it('is off on emulators and where the native module is missing (Expo Go)', () => {
  process.env.EXPO_PUBLIC_USE_EMULATOR = '1';
  expect(setUpAppCheck(app)).toBe('off');
  delete process.env.EXPO_PUBLIC_USE_EMULATOR;
  mockNative = null;
  expect(setUpAppCheck(app)).toBe('off');
  expect(mockInitJs).not.toHaveBeenCalled();
});

it('web uses reCAPTCHA Enterprise only when a site key is set', () => {
  mockPlatform.OS = 'web';
  expect(setUpAppCheck(app)).toBe('off');
  process.env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY = 'site-key';
  expect(setUpAppCheck(app)).toBe('web');
  expect(mockInitJs.mock.calls[0][1].provider.siteKey).toBe('site-key');
});

it('never throws, so a broken App Check cannot stop the app starting', () => {
  mockInitJs.mockImplementation(() => {
    throw new Error('already initialized');
  });
  expect(setUpAppCheck(app)).toBe('off');
});

it('reads the expiry from the token, or falls back to 5 minutes', () => {
  const now = 1_000_000_000_000;
  expect(tokenExpiry(jwt({ exp: now / 1000 + 60 }), now)).toBe(now + 60_000);
  expect(tokenExpiry('not-a-jwt', now)).toBe(now + 300_000);
  expect(tokenExpiry(jwt({ exp: now / 1000 - 60 }), now)).toBe(now + 300_000);
});
