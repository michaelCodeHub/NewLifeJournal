import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { deleteObject, getDownloadURL, listAll, ref, uploadBytes } from 'firebase/storage';
import { auth, db, storage } from '../../config/firebase';
import { settle } from './settle';

/**
 * Editing your own profile: names, photo and email.
 *
 * Names and the photo live on users/{uid} (`firstName`, `lastName`, `name`,
 * `picture`; see firestore.rules) and on the Firebase Auth user (displayName,
 * photoURL), so every place that shows you agrees. Photos are stored at
 * profilePhotos/{uid}/ (storage.rules: only you can write, images under 5 MB).
 *
 * Email changes are verified: the new address only replaces the old one once
 * the person taps the link Firebase sends to it (verifyBeforeUpdateEmail). That
 * is a sensitive change, so Firebase wants a recent sign-in: we re-check the
 * current password first.
 */

export const NAME_MAX_LENGTH = 50;
/** Images only, and small: the photo is shown at most ~100pt wide. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

/** First and last name from a stored full name ("User" is the old placeholder). */
export function splitName(name: string | null | undefined): { firstName: string; lastName: string } {
  const clean = (name ?? '').trim();
  if (!clean || clean === 'User') return { firstName: '', lastName: '' };
  const [first, ...rest] = clean.split(/\s+/);
  return { firstName: first, lastName: rest.join(' ') };
}

export const fullName = (firstName: string, lastName: string) => [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');

export interface NameErrors {
  firstName?: string;
  lastName?: string;
}

export function validateNames(firstName: string, lastName: string): NameErrors {
  const errors: NameErrors = {};
  if (!firstName.trim()) errors.firstName = 'Enter your first name';
  else if (firstName.trim().length > NAME_MAX_LENGTH) errors.firstName = `Use ${NAME_MAX_LENGTH} characters or fewer`;
  if (lastName.trim().length > NAME_MAX_LENGTH) errors.lastName = `Use ${NAME_MAX_LENGTH} characters or fewer`;
  return errors;
}

/** Who manages this account's email: we can only change it for email/password accounts. */
export function emailProvider(user: FirebaseUser | null): 'password' | 'google' | 'other' {
  const ids = user?.providerData.map((p) => p.providerId) ?? [];
  if (ids.includes('password')) return 'password';
  if (ids.includes('google.com')) return 'google';
  return 'other';
}

export async function saveNames(uid: string, firstName: string, lastName: string): Promise<string> {
  const name = fullName(firstName, lastName);
  await settle(
    updateDoc(doc(db, 'users', uid), { firstName: firstName.trim(), lastName: lastName.trim(), name }),
    'saveNames'
  );
  const current = auth.currentUser;
  if (current) await updateProfile(current, { displayName: name }).catch(() => undefined);
  return name;
}

/** Uploads a new photo (replacing the old ones) and returns its URL. */
export async function uploadProfilePhoto(uid: string, fileUri: string, mimeType = 'image/jpeg'): Promise<string> {
  const blob = await (await fetch(fileUri)).blob();
  if (blob.size > PHOTO_MAX_BYTES) throw new Error('That photo is too large. Choose one under 5 MB.');
  const ext = mimeType.includes('png') ? 'png' : mimeType.includes('webp') ? 'webp' : 'jpg';
  const photoRef = ref(storage, `profilePhotos/${uid}/${Date.now()}.${ext}`);
  await uploadBytes(photoRef, blob, { contentType: mimeType });
  const url = await getDownloadURL(photoRef);
  await settle(updateDoc(doc(db, 'users', uid), { picture: url }), 'savePhoto');
  const current = auth.currentUser;
  if (current) await updateProfile(current, { photoURL: url }).catch(() => undefined);
  // Old photos: no longer shown anywhere new, so don't keep them.
  void deleteOtherPhotos(uid, photoRef.fullPath);
  return url;
}

export async function removeProfilePhoto(uid: string): Promise<void> {
  await settle(updateDoc(doc(db, 'users', uid), { picture: null }), 'removePhoto');
  const current = auth.currentUser;
  if (current) await updateProfile(current, { photoURL: null }).catch(() => undefined);
  void deleteOtherPhotos(uid, null);
}

async function deleteOtherPhotos(uid: string, keepPath: string | null) {
  try {
    const all = await listAll(ref(storage, `profilePhotos/${uid}`));
    await Promise.all(all.items.filter((i) => i.fullPath !== keepPath).map((i) => deleteObject(i).catch(() => undefined)));
  } catch {
    /* best effort */
  }
}

export type EmailChangeError = 'wrong-password' | 'email-in-use' | 'invalid-email' | 'same-email' | 'too-many' | 'unknown';

/**
 * Sends a verification link to `newEmail`. The account's email changes only when
 * the link is opened; until then the old address keeps working.
 */
export async function requestEmailChange(
  newEmail: string,
  currentPassword: string
): Promise<{ ok: true } | { ok: false; error: EmailChangeError }> {
  const user = auth.currentUser;
  if (!user?.email) return { ok: false, error: 'unknown' };
  const email = newEmail.trim();
  if (email.toLowerCase() === user.email.toLowerCase()) return { ok: false, error: 'same-email' };
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await verifyBeforeUpdateEmail(user, email);
    return { ok: true };
  } catch (e: any) {
    const code = String(e?.code ?? e?.message ?? '');
    if (code.includes('wrong-password') || code.includes('invalid-credential')) return { ok: false, error: 'wrong-password' };
    if (code.includes('email-already-in-use')) return { ok: false, error: 'email-in-use' };
    if (code.includes('invalid-email') || code.includes('invalid-new-email')) return { ok: false, error: 'invalid-email' };
    if (code.includes('too-many-requests')) return { ok: false, error: 'too-many' };
    return { ok: false, error: 'unknown' };
  }
}

export async function resendEmailVerification(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  try {
    await sendEmailVerification(user);
    return true;
  } catch {
    return false;
  }
}

/** Re-reads the account from Firebase (verified status, a just-confirmed new email). */
export async function reloadAccount(): Promise<FirebaseUser | null> {
  const user = auth.currentUser;
  if (!user) return null;
  await user.reload().catch(() => undefined);
  return auth.currentUser;
}

/** Keeps users/{uid}.email in step with the account after a verified change. */
export async function syncProfileEmail(uid: string, email: string): Promise<void> {
  await settle(updateDoc(doc(db, 'users', uid), { email }), 'syncEmail');
}
