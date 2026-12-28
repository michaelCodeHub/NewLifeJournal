import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { SectionHeader, TileGrid, ToolTile, type Tone } from '../ui';
import { unpinnedViews, VIEW_SUBTITLES, viewPath, type TabBarMode } from '../../constants/tabBar';
import { useTabBarConfig } from '../../hooks/useTabBarConfig';

const TONE: Record<string, Tone> = { timeline: 'rose', community: 'plum' };

/**
 * Top of Tools (QA F-05 §5): Journal and/or Community when they aren't on the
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
      <TileGrid columns={views.length}>
        {views.map((v) => (
          <ToolTile
            key={v.id}
            icon={v.icon}
            tone={TONE[v.id] ?? 'neutral'}
            label={v.title}
            accessibilityLabel={`${v.title}, ${VIEW_SUBTITLES[mode][v.id]}`}
            onPress={() => router.navigate(viewPath(mode, v.id) as any)}
          />
        ))}
      </TileGrid>
    </View>
  );
}
