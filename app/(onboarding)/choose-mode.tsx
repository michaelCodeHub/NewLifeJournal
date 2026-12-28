import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { cornerCurveStyle, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { PressableScale, Text } from '../../components/ui';
import { SetupScreen } from '../../components/onboarding/SetupScreen';
import { ILLUSTRATIONS } from '../../constants/illustrations';
import { getPregnancyGrowthImage } from '../../constants/pregnancyGrowthImages';
import { trackEvent } from '../../services/monitoring/analytics';

export default function ChooseModeScreen() {
  const router = useRouter();

  useEffect(() => {
    trackEvent('onboarding_started');
  }, []);

  const pick = (mode: 'pregnancy' | 'baby') => {
    trackEvent('onboarding_mode_selected');
    router.push(mode === 'baby' ? '/(onboarding)/create-baby' : '/(onboarding)/create-pregnancy');
  };

  return (
    <SetupScreen step={1} title="What are you tracking?" body="You can switch later. Everything stays in one private journal.">
      <ModeCard
        title="My pregnancy"
        body="Week by week, with visits, symptoms, kicks and an AI assistant"
        label="Track my pregnancy"
        tint="primaryLight"
        art={getPregnancyGrowthImage(30)}
        round
        onPress={() => pick('pregnancy')}
      />
      <ModeCard
        title="My baby"
        body="Feeds, sleep, diapers, growth and vaccines"
        label="Track my baby"
        tint="blueTint"
        art={ILLUSTRATIONS.booties}
        onPress={() => pick('baby')}
      />
    </SetupScreen>
  );
}

function ModeCard({
  title,
  body,
  label,
  tint,
  art,
  round,
  onPress,
}: {
  title: string;
  body: string;
  label: string;
  tint: 'primaryLight' | 'blueTint';
  art: number;
  /** Week pictures have a paper background: show them as a disc. */
  round?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.card, cornerCurveStyle(), { backgroundColor: colors[tint] }]}
    >
      <View style={[styles.disc, { backgroundColor: colors.ringTrack }]} />
      <Image source={art} style={[styles.art, round && styles.artRound]} contentFit="contain" accessible={false} />
      <View style={styles.cardText}>
        <Text variant="title2">{title}</Text>
        <Text variant="callout" color="textSecondary">
          {body}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 230, borderRadius: RADIUS.xl, overflow: 'hidden', justifyContent: 'flex-end', padding: SPACE.xl },
  disc: { position: 'absolute', right: -26, top: -36, width: 216, height: 216, borderRadius: 108, opacity: 0.7 },
  art: { position: 'absolute', right: 8, top: 8, width: 144, height: 144 },
  artRound: { borderRadius: 72 },
  cardText: { gap: 2, maxWidth: 270 },
});
