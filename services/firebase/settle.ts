import { logError } from '../monitoring/errorLogger';

/**
 * How long a save waits for the server before the app moves on.
 *
 * Firestore applies a write to the local cache straight away (every onSnapshot
 * list shows it at once) and keeps sending it to the server in the background,
 * even across going offline. Waiting for the server's confirmation made every
 * save take one or two network round trips (worse on long-polling mobile
 * connections), so the form, toast and navigation all felt slow.
 *
 * A quick server answer still counts: if the server rejects the write within
 * this window (e.g. a security rule), the caller gets the error as before.
 */
export const SAVE_CONFIRM_WAIT_MS = 700;

/**
 * Resolves when the write is confirmed or after `waitMs`, whichever is first.
 * A rejection inside the window is thrown; a later one is logged (the change
 * then disappears from the lists when Firestore rolls it back).
 */
export function settle(write: Promise<unknown>, what: string, waitMs = SAVE_CONFIRM_WAIT_MS): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  const confirmed = Promise.resolve(write).then(
    () => {
      settled = true;
    },
    (err) => {
      if (settled) {
        // Already moved on: record it rather than leave an unhandled rejection.
        logError(err, { screen: 'firestore', action: what });
        return;
      }
      settled = true;
      throw err;
    }
  );
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(() => {
      settled = true;
      resolve();
    }, waitMs);
  });
  return Promise.race([confirmed, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
