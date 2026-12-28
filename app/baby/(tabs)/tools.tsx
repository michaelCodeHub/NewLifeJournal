import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, ListRow, Screen, SectionHeader } from '../../../components/ui';
import { useBaby } from '../../../context/BabyContext';
import { AskButton } from '../../../components/chat/AskEntry';
import { ViewsSection } from '../../../components/tools/ViewsSection';

/** Baby mode's tools, grouped by job — same layout as the pregnancy Tools tab. */
export default function BabyToolsScreen() {
  const router = useRouter();
  const { baby } = useBaby();

  return (
    <Screen header={{ title: 'Tools', right: <AskButton /> }}>
      <ViewsSection mode="baby" />
      <View>
        <SectionHeader title="Track" />
        <Card padded={false}>
          <ListRow
            icon="scale-outline"
            tone="green"
            tile
            title="Growth"
            subtitle="Weight, length and head circumference"
            onPress={() => router.push('/baby/growth')}
          />
          <ListRow
            icon="medical-outline"
            tone="red"
            tile
            title="Health & vaccines"
            subtitle="Vaccines, checkups, illnesses, medicines"
            onPress={() => router.push('/baby/health')}
            last
          />
        </Card>
      </View>

      {baby?.fromPregnancyId ? (
        <View>
          <SectionHeader title="Memories" />
          <Card padded={false}>
            <ListRow
              icon="book-outline"
              tone="gold"
              tile
              title="Before you were born"
              subtitle="Your pregnancy journal, week by week"
              onPress={() => router.push({ pathname: '/(pregnancy)/pregnancy-history', params: { id: baby.fromPregnancyId! } })}
              last
            />
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
