import { useRouter } from 'expo-router';
import { useOptionalAuth } from '../../context/AuthContext';
import { useTheme, kit } from '../../context/ThemeContext';
import { BABY_MODE_ENABLED } from '../../constants/features';
import { PersonAvatar } from '../community/shared';
import { PressableScale } from '../ui';
import { headerButtonLift } from '../ui/Screen';
import { usePersonName } from '../../hooks/usePersonName';

/** Your photo or initial at the top right of every tab: the way into Profile, which has its own back button. */
export function ProfileButton() {
  const router = useRouter();
  const auth = useOptionalAuth();
  const { name } = usePersonName();
  const { isDark, colors } = useTheme();
  const baby = BABY_MODE_ENABLED && auth?.userProfile?.currentMode === 'baby';
  const size = kit().header.actionSize;
  return (
    <PressableScale
      onPress={() => router.navigate(baby ? '/baby/(tabs)/profile' : '/(pregnancy)/(tabs)/profile')}
      scaleTo={0.94}
      hitSlop={4}
      accessibilityLabel="Profile"
      style={{ width: size, height: size, borderRadius: size / 2, ...headerButtonLift(isDark, colors.border) }}
    >
      <PersonAvatar
        plain
        size={size}
        photo={auth?.userProfile?.picture ?? auth?.user?.photoURL ?? null}
        name={name}
      />
    </PressableScale>
  );
}
