import { useAuth } from '../context/AuthContext';
import { BABY_MODE_ENABLED } from '../constants/features';

/** True while the person is in the baby journal (and baby mode is switched on). */
export function useBabyMode(): boolean {
  const { userProfile } = useAuth();
  return BABY_MODE_ENABLED && userProfile?.currentMode === 'baby';
}
