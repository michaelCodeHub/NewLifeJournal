import { useOptionalAuth } from '../context/AuthContext';
import { useOptionalPregnancy } from '../context/PregnancyContext';
import { firstNameOf, personName } from '../lib/personName';

/** The signed-in person's name and first name (see lib/personName.ts); "" when unknown. */
export function usePersonName(): { name: string; firstName: string } {
  const auth = useOptionalAuth();
  const pregnancy = useOptionalPregnancy();
  const name = personName({
    profileName: auth?.userProfile?.name,
    motherName: pregnancy?.pregnancy?.motherName,
    displayName: auth?.user?.displayName,
  });
  return { name, firstName: firstNameOf(name) };
}
