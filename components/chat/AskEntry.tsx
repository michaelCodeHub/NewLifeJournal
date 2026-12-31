import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useOptionalAuth } from '../../context/AuthContext';
import { BABY_MODE_ENABLED } from '../../constants/features';
import { useTheme, SPACE } from '../../context/ThemeContext';
import { haptics } from '../../lib/haptics';
import { Card, HeaderAction, Text } from '../ui';
import { Icon } from '../ui/Icon';
import { AssistantAvatar } from './MessageBubble';

/**
 * Ask is not in the bottom bar (five tabs): it opens from a chat bubble at the top
 * of every tab and from a card on Home. It's still the `chat` tab route, shown
 * full screen with a back button that returns to where you were.
 */
function useOpenAsk() {
  const router = useRouter();
  const auth = useOptionalAuth();
  const baby = BABY_MODE_ENABLED && auth?.userProfile?.currentMode === 'baby';
  return () => router.navigate(baby ? '/baby/(tabs)/chat' : '/(pregnancy)/(tabs)/chat');
}

/**
 * The assistant in a tab's top bar: a line chat bubble, the same kind of header button
 * as the bell beside it. Inside the chat the assistant keeps its brand badge.
 */
export function AskButton() {
  const openAsk = useOpenAsk();
  return (
    <HeaderAction
      name="chatbubble-outline"
      onPress={() => {
        haptics.light();
        openAsk();
      }}
      accessibilityLabel="Ask the assistant"
    />
  );
}

/** "Ask anything" on Home: the obvious way into the assistant. */
export function AskCard({ hint }: { hint: string }) {
  const openAsk = useOpenAsk();
  const { colors } = useTheme();
  return (
    <Card onPress={openAsk} accessibilityLabel={`Ask anything. ${hint}`} style={styles.card}>
      <AssistantAvatar size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="headline">Ask anything</Text>
        <Text variant="footnote" color="textSecondary" numberOfLines={2}>
          {hint}
        </Text>
      </View>
      <Icon name="chevron-forward" size={16} color={colors.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
});
