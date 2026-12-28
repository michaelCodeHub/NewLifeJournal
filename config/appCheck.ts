import { Platform } from 'react-native';
import type { FirebaseApp } from 'firebase/app';
import { CustomProvider, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { loadAppCheck, loadFirebaseApp } from '../services/monitoring/nativeModules';

/**
 * Firebase App Check: proves calls come from our real app, so a stolen project
 * config can't spend the AI budget. aiChat rejects calls without a token once
 * ENFORCE_APP_CHECK=true on the server (functions/src/aiChat.ts).
 *
 *  - iOS: App Attest, falling back to DeviceCheck. Android: Play Integrity.
 *    Dev builds use the debug provider (register the token printed in the
 *    native log in the Firebase console, or set EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN).
 *    The native SDK makes the token; the JS SDK (which our callables use) gets
 *    it through a CustomProvider.
 *  - Web: reCAPTCHA Enterprise, only when EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY
 *    is set. Without it web sends no token, so web Ask stops working once
 *    enforcement is on.
 *  - Emulators and Expo Go (no native module): off.
 *
 * Never throws: a missing token must not stop the app from starting.
 */
export function setUpAppCheck(app: FirebaseApp): 'native' | 'web' | 'off' {
  if (process.env.EXPO_PUBLIC_USE_EMULATOR === '1') return 'off';
  try {
    if (Platform.OS === 'web') {
      const siteKey = process.env.EXPO_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
      if (!siteKey) return 'off';
      initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
      return 'web';
    }

    const rnfb = loadAppCheck();
    const nativeApp = loadFirebaseApp();
    if (!rnfb || !nativeApp) return 'off';

    // Dev builds only: a debug token in a release bundle would let anyone skip App Check.
    const debugToken = __DEV__ ? process.env.EXPO_PUBLIC_APPCHECK_DEBUG_TOKEN || undefined : undefined;
    const provider = new rnfb.ReactNativeFirebaseAppCheckProvider();
    provider.configure({
      android: { provider: __DEV__ ? 'debug' : 'playIntegrity', debugToken },
      apple: { provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback', debugToken },
    });
    const ready = rnfb.initializeAppCheck(nativeApp.app(), { provider, isTokenAutoRefreshEnabled: true });
    // Keep an init failure from surfacing as an unhandled rejection; getToken reports it per call.
    ready.catch(() => {});

    initializeAppCheck(app, {
      provider: new CustomProvider({
        getToken: async () => {
          const { token } = await rnfb.getToken(await ready);
          return { token, expireTimeMillis: tokenExpiry(token) };
        },
      }),
      isTokenAutoRefreshEnabled: true,
    });
    return 'native';
  } catch (e) {
    if (__DEV__) console.warn('[appCheck] not set up:', e); // eslint-disable-line no-console
    return 'off';
  }
}

/** The token is a JWT; its `exp` says when the JS SDK must ask again. Falls back to 5 minutes. */
export function tokenExpiry(token: string, now = Date.now()): number {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '='))).exp;
    if (typeof exp === 'number' && exp * 1000 > now) return exp * 1000;
  } catch {
    // fall through
  }
  return now + 5 * 60 * 1000;
}
