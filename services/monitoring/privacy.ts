import { resetConsent } from './consent';
import { applyAnalyticsConsent } from './analytics';
import { applyCrashConsent } from './firebaseInit';

/**
 * Back to "nothing shared" when someone signs out or deletes their account:
 * forget their choices (analytics, crash reports, AI) so the next person on
 * this device starts with everything off, and switch the native SDKs off now
 * rather than at the next launch (otherwise automatic events such as
 * session_start would keep being collected for the rest of the session).
 */
export async function resetPrivacyChoices(): Promise<void> {
  await resetConsent();
  applyAnalyticsConsent(false);
  applyCrashConsent(false);
}
