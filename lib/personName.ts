/**
 * The person's name, the same everywhere (greeting, avatar initial, profile,
 * Community author, Edit profile). In order:
 *  1. the name set on the profile (Edit profile, or Google / Apple at sign-up);
 *  2. the name given in onboarding (the pregnancy's mother name);
 *  3. the sign-in account's display name.
 * Never "User": that is only the placeholder stored for email sign-ups that
 * haven't given a name yet.
 */
export const PLACEHOLDER_NAME = 'User';

const real = (name: string | null | undefined) => {
  const t = (name ?? '').trim();
  return t && t !== PLACEHOLDER_NAME ? t : '';
};

export function personName(sources: {
  profileName?: string | null;
  motherName?: string | null;
  displayName?: string | null;
}): string {
  return real(sources.profileName) || real(sources.motherName) || real(sources.displayName);
}

/** The first word of a name ("" when there is none). */
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? '';
