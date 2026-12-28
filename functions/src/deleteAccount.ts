import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { deleteUserData, RetryableDeleteError } from './deleteUserData';

/**
 * Permanently deletes the caller's account and everything tied to it
 * (App Store 5.1.1(v) / Google Play account-deletion requirement):
 *
 *  - users/{uid} and every subcollection (pregnancies, visits, symptoms,
 *    chat history, babies, blocked list, private usage/rate docs)
 *  - their community posts (with likes/comments under them), their comments
 *    and likes on other people's posts (keeping counters consistent)
 *  - their chat attachments in Cloud Storage
 *  - the Firebase Auth user itself (last, so a partial failure can be retried)
 *
 * The client must have signed in recently: Firebase only lets a user delete
 * themselves with a fresh token, and we apply the same rule here.
 */
const RECENT_SIGN_IN_SECONDS = 15 * 60;

export const deleteAccount = onCall({ timeoutSeconds: 300, memory: '512MiB', invoker: 'public' }, async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in required.');
  }
  const uid = request.auth.uid;
  const authTime = Number(request.auth.token.auth_time ?? 0);
  if (Date.now() / 1000 - authTime > RECENT_SIGN_IN_SECONDS) {
    throw new HttpsError('failed-precondition', 'requires-recent-login');
  }

  try {
    await deleteUserData(uid);
  } catch (err) {
    if (err instanceof RetryableDeleteError) throw new HttpsError('unavailable', err.message);
    throw err;
  }
  return { ok: true };
});
