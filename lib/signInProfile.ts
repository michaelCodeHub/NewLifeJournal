import type { Timestamp } from 'firebase/firestore';
import type { UserProfile } from '../types';

/** The sign-in fields of a Firebase user that the profile uses. */
export interface SignInUser {
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

/**
 * What sign-in merges into users/{uid}. Firestore rejects `undefined`, so every
 * field has a value: a doc that exists without `createdAt` (e.g. one made by
 * an admin script before the first sign-in) gets `now` (QA F-21).
 */
export function buildSignInProfile(existing: UserProfile | null, user: SignInUser, now: Timestamp): UserProfile {
  const profile: UserProfile = {
    email: user.email || '',
    // A name or photo edited in the app wins over the sign-in provider's.
    name: existing?.name || user.displayName || 'User',
    createdAt: existing?.createdAt ?? now,
    lastLogin: now,
    currentMode: existing ? existing.currentMode ?? null : null,
  };
  // Only include a photo when there is one (email/password sign-in has none).
  // An existing photo, or one the person removed (null), is kept as it is.
  if (!(existing && existing.picture !== undefined) && user.photoURL) {
    profile.picture = user.photoURL;
  }
  return profile;
}
