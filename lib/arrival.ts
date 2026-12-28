import type { Baby, Pregnancy } from '../types';

/**
 * Undo "Baby has arrived" (QA F-01). Pure helpers shared by pregnancy-mode You
 * and baby-mode You, so both offer the same undo, unlink the same babies and
 * show the same copy.
 */

/**
 * Offer the undo only for a completed pregnancy, and only while no other
 * pregnancy is active: reopening it then would leave two active pregnancies.
 */
export function canUndoArrival(pregnancies: Pick<Pregnancy, 'id' | 'status'>[], pregnancyId: string | undefined): boolean {
  if (!pregnancyId) return false;
  const target = pregnancies.find((p) => p.id === pregnancyId);
  if (!target || target.status !== 'completed') return false;
  return !pregnancies.some((p) => p.id !== pregnancyId && p.status === 'active');
}

/**
 * Babies the undo unlinks: every baby made from the pregnancy (twins share it),
 * plus the one the pregnancy points at, in case only that side of the link exists.
 */
export function linkedBabies<B extends Pick<Baby, 'id' | 'fromPregnancyId'>>(
  pregnancy: Pick<Pregnancy, 'id' | 'transitionedToBabyId'>,
  babies: B[]
): B[] {
  return babies.filter((b) => b.fromPregnancyId === pregnancy.id || b.id === pregnancy.transitionedToBabyId);
}

/** "Aria", "Aria and Leo", "Aria, Leo and Mia". */
const listNames = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** What the undo does to the pregnancy (the copy that was there before F-01). */
export const UNDO_ARRIVAL_PREGNANCY_COPY = 'Your pregnancy becomes active again and the week count picks up from today.';

/**
 * The name the copy uses for the profile screen: its on-screen header,
 * "Profile" (the tab bar shows only an icon). PM's call, Dec 2026.
 */
export const PROFILE_TAB_NAME = 'Profile';

/**
 * Confirm-sheet body. Names the way to remove a kept profile as steps, using
 * the labels on screen from where the user lands (pregnancy mode): Profile and
 * the baby's row, then Profile → "Edit" → "Remove this baby profile".
 * __tests__/ui/UndoArrival.test.tsx fails if those labels change.
 */
export function undoArrivalBody(babyNames: string[]): string {
  const names = babyNames.filter(Boolean);
  if (!names.length) return UNDO_ARRIVAL_PREGNANCY_COPY;
  const kept =
    names.length === 1
      ? `${names[0]}'s profile is kept. To remove it, open ${PROFILE_TAB_NAME} and tap ${names[0]}, then go to ${PROFILE_TAB_NAME} → Edit → Remove this baby profile.`
      : `${listNames(names)}'s profiles are kept. To remove one, open ${PROFILE_TAB_NAME} and tap its name, then go to ${PROFILE_TAB_NAME} → Edit → Remove this baby profile.`;
  return `${kept} ${UNDO_ARRIVAL_PREGNANCY_COPY}`;
}

/**
 * The baby's name for pregnancy Home after the birth (the hero and the journal card).
 * Read-only fallback (Priya, v1): the name given in the pregnancy, then the linked
 * baby's name, then "Your baby". Works in sentences: "Mia is here", "Your baby's journal".
 */
export function babyDisplayName(
  pregnancy: Pick<Pregnancy, 'babyName' | 'transitionedToBabyId'>,
  babies: Pick<Baby, 'id' | 'name'>[]
): string {
  const fromPregnancy = pregnancy.babyName?.trim();
  if (fromPregnancy) return fromPregnancy;
  const linked = pregnancy.transitionedToBabyId
    ? babies.find((b) => b.id === pregnancy.transitionedToBabyId)?.name?.trim()
    : undefined;
  return linked || 'Your baby';
}
