import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { FeatureTile, Screen, SectionHeader, TileGrid, ToolTile, type Tone } from '../../../components/ui';
import { useSubscription } from '../../../context/SubscriptionContext';
import { FEATURE_BY_NAME } from '../../../lib/featurePriority';
import { ProfileButton } from '../../../components/profile/ProfileButton';
import { ViewsSection } from '../../../components/tools/ViewsSection';

type Group = { title: string; items: { name: string; tone: Tone; label?: string; premium?: boolean }[] };

/** The two timers people reach for in a hurry, as large tiles. */
const FEATURED: { name: string; tone: Tone; title: string; subtitle: string }[] = [
  { name: 'kickcounter', tone: 'rose', title: 'Kick counter', subtitle: 'Count to ten' },
  { name: 'contractiontimer', tone: 'plum', title: 'Contractions', subtitle: 'Time the gaps' },
];

/** Every other tool, grouped by job. */
const GROUPS: Group[] = [
  {
    title: 'Your health',
    items: [
      { name: 'symptoms', tone: 'orange' },
      { name: 'visits', tone: 'blue', label: 'Visits' },
      { name: 'charts', tone: 'green', label: 'Charts', premium: true },
    ],
  },
  {
    title: 'Get ready',
    items: [
      { name: 'checklist', tone: 'gold', label: 'Checklist' },
      { name: 'birthplan', tone: 'rose', premium: true },
      { name: 'notifications', tone: 'plum' },
    ],
  },
  {
    title: 'Share',
    items: [
      { name: 'export', tone: 'blue', label: 'PDF report', premium: true },
      { name: 'sharetimeline', tone: 'green', label: 'Share journal', premium: true },
    ],
  },
];

export default function ToolsScreen() {
  const router = useRouter();
  const { isPremium } = useSubscription();
  const open = (name: string) => () => router.push(FEATURE_BY_NAME[name].route as any);

  return (
    <Screen header={{ title: 'Tools', right: <ProfileButton /> }}>
      <ViewsSection mode="pregnancy" />
      <TileGrid columns={2}>
        {FEATURED.map((f) => (
          <FeatureTile
            key={f.name}
            icon={FEATURE_BY_NAME[f.name].icon}
            tone={f.tone}
            title={f.title}
            subtitle={f.subtitle}
            onPress={open(f.name)}
          />
        ))}
      </TileGrid>
      {GROUPS.map((g) => (
        <View key={g.title}>
          <SectionHeader title={g.title} />
          <TileGrid>
            {g.items.map((item) => (
              <ToolTile
                key={item.name}
                icon={FEATURE_BY_NAME[item.name].icon}
                tone={item.tone}
                label={item.label ?? FEATURE_BY_NAME[item.name].title}
                locked={item.premium && !isPremium}
                onPress={open(item.name)}
              />
            ))}
          </TileGrid>
        </View>
      ))}
    </Screen>
  );
}
