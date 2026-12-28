import { useRouter } from 'expo-router';
import { FeatureTile, NotchCard, Screen, TileGrid } from '../../../components/ui';
import { BABY_LOOK } from '../../../lib/baby';
import { useBaby } from '../../../context/BabyContext';
import { ProfileButton } from '../../../components/profile/ProfileButton';
import { ViewsSection } from '../../../components/tools/ViewsSection';

/** Baby mode's tools, grouped by job — same layout as the pregnancy Tools tab. */
export default function BabyToolsScreen() {
  const router = useRouter();
  const { baby } = useBaby();

  return (
    <Screen header={{ title: 'Tools', right: <ProfileButton /> }}>
      <ViewsSection mode="baby" />
      <TileGrid columns={2}>
        <FeatureTile
          icon={BABY_LOOK.growth.icon}
          tone={BABY_LOOK.growth.tone}
          title="Growth"
          subtitle="Weight and length"
          onPress={() => router.push('/baby/growth')}
        />
        <FeatureTile
          icon={BABY_LOOK.health.icon}
          tone={BABY_LOOK.health.tone}
          title="Health"
          subtitle="Vaccines, checkups"
          onPress={() => router.push('/baby/health')}
        />
      </TileGrid>

      {baby?.fromPregnancyId ? (
        <NotchCard
          tone="gold"
          icon="book-outline"
          eyebrow="Memories"
          title="Before you were born"
          action="Open"
          onPress={() => router.push({ pathname: '/(pregnancy)/pregnancy-history', params: { id: baby.fromPregnancyId! } })}
        />
      ) : null}
    </Screen>
  );
}
