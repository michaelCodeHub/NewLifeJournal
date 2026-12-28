// Thin wrapper around @react-native-firebase/analytics.
//
// Every call site in the app should import trackEvent/trackScreen/etc from
// HERE, never straight from '@react-native-firebase/analytics'. That keeps
// the rest of the codebase decoupled from the underlying analytics provider
// in case it's ever swapped out.
//
// The actual native module is loaded lazily via loadAnalytics() (see
// nativeModules.ts) rather than a top-level `import` — a static import
// throws immediately in any environment without the native module linked
// (Expo Go, web, or a dev-client build predating the config plugins).
import { isNativeMonitoringAvailable, loadAnalytics } from './nativeModules';
import { getConsent } from './consent';

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

/**
 * PRIVACY: analytics may only ever carry these non-health parameters. Anything
 * else (pregnancy week, symptom type, severity, visit type, kick/contraction
 * counts, error text…) is dropped here, so a careless call site can't leak
 * health data to a third party. Add a key only if it can never describe the
 * user's body, pregnancy or care.
 */
export const ALLOWED_PARAMS = new Set([
  'method',
  'success',
  'response_time_ms',
  'screen',
  'action',
  'fatal',
  'source',
  // Bounded enums only (docs/specs/ANALYTICS_EVENTS_V1.md, rule 4):
  'mode', // 'pregnancy' | 'baby'
  'plan', // 'free' | 'plus'
  'item', // a fixed id: tool id, RevenueCat package id ('monthly' | 'annual' | …), reminder id
  'error_code', // a code (see errorCode), never the message
  'view', // week hero picture: 'size' | 'baby'
]);

/** Which journal the person is in, for `mode`. */
export type AppMode = 'pregnancy' | 'baby';
/** The plan, for `plan` ("premium" in code is "Plus" to people). */
export const planOf = (isPremium: boolean): 'free' | 'plus' => (isPremium ? 'plus' : 'free');

/** A code-shaped value: lowercase letters, digits, "/", "-", "_" (e.g. "auth/wrong-password"). */
const CODE = /^[a-z0-9][a-z0-9/_-]{0,39}$/;

/**
 * The error's code for `error_code` — Firebase Functions ("resource-exhausted"),
 * Auth ("auth/wrong-password") or RevenueCat ("purchase_not_allowed_error") —
 * and never its message (messages can quote what the person typed). Anything
 * that isn't a short code becomes "unknown".
 */
export function errorCode(err: unknown): string {
  const e = err as { code?: unknown; message?: unknown } | null | undefined;
  let raw: string | undefined;
  if (typeof e?.code === 'string') raw = e.code;
  else if (typeof e?.code === 'number') raw = String(e.code);
  else if (typeof e?.message === 'string') raw = e.message.match(/\bauth\/[a-z-]+/)?.[0];
  else if (typeof err === 'string') raw = err.match(/\bauth\/[a-z-]+/)?.[0];
  if (!raw) return 'unknown';
  const code = raw.replace(/^functions\//, '').toLowerCase();
  return CODE.test(code) ? code : 'unknown';
}

// Keep allowlisted keys, strip undefined values (Firebase Analytics rejects them).
export const cleanParams = (params?: AnalyticsParams) => {
  if (!params) return undefined;
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && ALLOWED_PARAMS.has(key)) cleaned[key] = value;
  }
  return cleaned;
};

/**
 * Runs an analytics call so that it can never throw into the app: `analytics()`
 * itself throws synchronously when the native SDK isn't set up (e.g. "No
 * Firebase App '[DEFAULT]' has been created"), and that used to surface as an
 * error when tapping "Share anonymous usage".
 */
const safely = (what: string, run: (analytics: NonNullable<ReturnType<typeof loadAnalytics>>) => Promise<unknown> | void) => {
  const analytics = loadAnalytics();
  if (!analytics) return;
  try {
    const pending = run(analytics);
    if (pending && typeof (pending as Promise<unknown>).catch === 'function') {
      (pending as Promise<unknown>).catch((err: unknown) => console.warn(`[analytics] ${what} failed`, err));
    }
  } catch (err) {
    console.warn(`[analytics] ${what} failed`, err);
  }
};

/** Only send anything when the user opted in (Profile → Share anonymous usage). */
const canTrack = () => getConsent().analytics && isNativeMonitoringAvailable();

/** Apply the user's analytics choice to the native SDK (auto-collection is off by default in firebase.json). */
export const applyAnalyticsConsent = (enabled: boolean): void => {
  if (!isNativeMonitoringAvailable()) return;
  safely('update collection setting', (analytics) => analytics().setAnalyticsCollectionEnabled(enabled));
  // Never used for ads (PRD 10.2): ad storage / personalisation stay denied either way.
  safely('set consent mode', (analytics) =>
    analytics().setConsent?.({ ad_storage: false, ad_user_data: false, ad_personalization: false, analytics_storage: enabled })
  );
};

// Fire a custom engagement event (e.g. "visit_added", "chat_message_sent").
// Fire-and-forget by design — analytics should never block or throw into
// the calling code path.
export const trackEvent = (name: string, params?: AnalyticsParams): void => {
  if (!canTrack()) return;
  safely(`log event "${name}"`, (analytics) => analytics().logEvent(name, cleanParams(params)));
};

// Track a screen view. Call this from the root layout's navigation listener
// rather than sprinkling it through individual screens.
export const trackScreen = (screenName: string): void => {
  if (!canTrack()) return;
  safely(`log screen "${screenName}"`, (analytics) =>
    analytics().logScreenView({ screen_name: screenName, screen_class: screenName })
  );
};

// Usage analytics are anonymous (the Profile switch says "Share anonymous
// usage", the privacy policy and the iOS privacy manifest declare usage data
// as not linked to the user). So the account id is never attached: this only
// ever clears any id an older build set. Retention is still measurable from
// Firebase's per-install app instance id.
export const setAnalyticsUserId = (_uid: string | null): void => {
  if (!canTrack()) return;
  safely('clear user id', (analytics) => analytics().setUserId(null));
};

export const setAnalyticsUserProperties = (props: Record<string, string | null>): void => {
  if (!canTrack()) return;
  safely('set user properties', (analytics) => analytics().setUserProperties(props));
};
