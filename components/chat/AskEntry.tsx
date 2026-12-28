import { useRouter } from 'expo-router';
import { useOptionalAuth } from '../../context/AuthContext';
import { BABY_MODE_ENABLED } from '../../constants/features';
import { NotchCard } from '../ui';

/**
 * Ask has its own icon in the bar and this card on Home. It's the `chat` tab route,
 * shown full screen with a back button that returns to where you were.
 */
export function AskCard({ eyebrow = 'Ask anything', hint }: { eyebrow?: string; hint: string }) {
  const router = useRouter();
  const auth = useOptionalAuth();
  const baby = BABY_MODE_ENABLED && auth?.userProfile?.currentMode === 'baby';
  return (
    <NotchCard
      tone="plum"
      icon="sparkles-outline"
      eyebrow={eyebrow}
      title={hint}
      action="Ask"
      onPress={() => router.navigate(baby ? '/baby/(tabs)/chat' : '/(pregnancy)/(tabs)/chat')}
    />
  );
}
