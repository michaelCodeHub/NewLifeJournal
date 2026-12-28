import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, ListRow, SectionHeader, Tone } from '../ui';
import { unpinnedViews, VIEW_SUBTITLES, viewPath, type TabBarMode } from '../../constants/tabBar';
import { useTabBarConfig } from '../../hooks/useTabBarConfig';

const TONE: Record<string, Tone> = { timeline: 'teal', community: 'plum' };

/**
 * Top of Tools (QA F-05 §5): Timeline and/or Community when they aren't on the
 * bottom bar, so nothing becomes unreachable. Empty (renders nothing) on the
 * default bar. Opening one switches to its tab; the bar then lights up Tools.
 */
export function ViewsSection({ mode }: { mode: TabBarMode }) {
  const router = useRouter();
  const { slots } = useTabBarConfig(mode);
  const views = unpinnedViews(slots, mode);
  if (!views.length) return null;
  return (
    <View>
      <SectionHeader title="Views" />
      <Card padded={false}>
        {views.map((v, i) => (
          <ListRow
            key={v.id}
            icon={v.icon}
            tone={TONE[v.id] ?? 'neutral'}
            tile
            title={v.title}
            subtitle={VIEW_SUBTITLES[mode][v.id]}
            onPress={() => router.navigate(viewPath(mode, v.id) as any)}
            last={i === views.length - 1}
          />
        ))}
      </Card>
    </View>
  );
}
