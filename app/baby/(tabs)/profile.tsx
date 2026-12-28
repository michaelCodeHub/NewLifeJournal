import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../../context/AuthContext';
import { usePregnancy } from '../../../context/PregnancyContext';
import { useBaby } from '../../../context/BabyContext';
import { Card, HeaderAction, ListRow, Screen, SectionHeader } from '../../../components/ui';
import { AccountSections, PastPregnancies, ProfileHeader } from '../../../components/profile/ProfileParts';
import { UndoArrivalSheet } from '../../../components/profile/UndoArrivalSheet';
import { canUndoArrival } from '../../../lib/arrival';
import { ageLabel } from '../../../lib/baby';
import { longDate } from '../../../lib/journal';
import type { IconName } from '../../../components/ui/Icon';
import { personName } from '../../../lib/personName';

/** "You" in baby mode (F31): the baby, other babies, the pregnancy journal, then the shared account sections. */
export default function BabyProfileScreen() {
  const router = useRouter();
  const { user, userProfile, setCurrentMode } = useAuth();
  const { pregnancy, pregnancies } = usePregnancy();
  const { baby, babies, selectBaby } = useBaby();

  const displayName =
    personName({ profileName: userProfile?.name, motherName: pregnancy?.motherName, displayName: user?.displayName }) || 'You';
  const others = babies.filter((b) => b.id !== baby?.id);
  const [confirmUndo, setConfirmUndo] = useState(false);
  // The finished pregnancy this baby came from, if the undo is allowed for it (F-01).
  const birthPregnancy = baby?.fromPregnancyId ? pregnancies.find((p) => p.id === baby.fromPregnancyId) : undefined;
  const canUndo = !!birthPregnancy && canUndoArrival(pregnancies, birthPregnancy.id);

  const toPregnancy = async () => {
    await setCurrentMode('pregnancy');
    router.replace('/(pregnancy)/(tabs)/home');
  };

  return (
    <Screen
      header={{
        variant: 'bar',
        title: 'Profile',
        right: <HeaderAction name="create-outline" onPress={() => router.push('/(pregnancy)/editprofile')} accessibilityLabel="Edit profile" />,
      }}
      hills={{ tone: 'blue', height: 300 }}
    >
      <ProfileHeader displayName={displayName} />

      {baby ? (
        <View>
          <SectionHeader title={baby.name} action="Edit" onAction={() => router.push('/baby/editbaby')} />
          <Card padded={false}>
            {(
              [
                ['happy-outline', 'Age', ageLabel(baby.birthDate.toDate())],
                ['calendar-outline', 'Born', longDate(baby.birthDate.toDate())],
                ['scale-outline', 'Birth weight', baby.birthWeight ? `${baby.birthWeight} kg` : undefined],
                ['resize-outline', 'Birth length', baby.birthHeight ? `${baby.birthHeight} cm` : undefined],
              ] as [IconName, string, string | undefined][]
            )
              .filter(([, , v]) => !!v)
              .map(([icon, title, value], i, rows) => (
                <ListRow key={title} icon={icon} title={title} value={value} last={i === rows.length - 1} />
              ))}
          </Card>
        </View>
      ) : null}

      <View>
        <SectionHeader title="Journals" />
        <Card padded={false}>
          {others.map((b) => (
            <ListRow
              key={b.id}
              icon="happy-outline"
              title={b.name}
              subtitle={ageLabel(b.birthDate.toDate())}
              value="Switch"
              onPress={() => selectBaby(b.id)}
            />
          ))}
          {baby?.fromPregnancyId ? (
            <ListRow
              icon="book-outline"
              title="Before you were born"
              subtitle="Your pregnancy journal"
              onPress={() => router.push({ pathname: '/(pregnancy)/pregnancy-history', params: { id: baby.fromPregnancyId! } })}
            />
          ) : null}
          {canUndo ? (
            <ListRow icon="arrow-undo-outline" title="Undo “Baby has arrived”" chevron={false} onPress={() => setConfirmUndo(true)} />
          ) : null}
          {pregnancy?.status === 'active' ? (
            <ListRow icon="swap-horizontal-outline" title="Switch to pregnancy journal" onPress={toPregnancy} />
          ) : (
            <ListRow icon="leaf-outline" title="Start a new pregnancy" onPress={() => router.push('/(onboarding)/create-pregnancy')} />
          )}
          <ListRow icon="add-circle-outline" title="Add another baby" onPress={() => router.push('/(onboarding)/create-baby')} last />
        </Card>
      </View>

      <PastPregnancies exclude={[baby?.fromPregnancyId]} />

      <AccountSections />

      <UndoArrivalSheet pregnancy={birthPregnancy} visible={confirmUndo} onClose={() => setConfirmUndo(false)} switchToPregnancy />
    </Screen>
  );
}
