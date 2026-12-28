import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { IconName } from './ui/Icon';
import { useSegments } from 'expo-router';
import { useOpenPaywall } from '../hooks/useOpenPaywall';
import { paywallSourceFromSegments } from '../lib/paywallSource';
import { useSubscription } from '../context/SubscriptionContext';
import { GUTTER, RADIUS, SPACE, elevation, useTheme } from '../context/ThemeContext';
import { Button, DuoIcon, EmptyState, Pill, Screen, Text } from './ui';
import { PremiumPreview, PremiumPreviewKind } from './PremiumPreview';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

interface PremiumGateProps {
  /** Feature name shown in the header and on the upsell card, e.g. "Health charts". */
  title: string;
  /** One or two sentences on what upgrading unlocks for this feature. */
  description: string;
  /** Feature icon, shown in the soft tile above the title. */
  icon?: IconName;
  /** Sample of the feature, shown faded above the upsell so the page isn't empty. */
  preview?: PremiumPreviewKind;
  /** Render a back-button header bar (default). Pass false when embedding inside another Screen. */
  header?: boolean;
  children: React.ReactNode;
}

/**
 * Wraps a screen's content. Renders `children` unchanged for premium users;
 * renders an upgrade prompt instead of the feature for free users.
 *
 * Usage: put this as the outermost return once all of a screen's hooks have
 * already run, e.g.:
 *
 *   if (!isPremium) {
 *     return <PremiumGate title="Health charts" description="..." preview="charts">{null}</PremiumGate>;
 *   }
 */
export default function PremiumGate({ title, description, icon = 'sparkles', preview, header = true, children }: PremiumGateProps) {
  const { isPremium } = useSubscription();
  const { colors, isDark } = useTheme();
  const openPaywall = useOpenPaywall(paywallSourceFromSegments(useSegments()));

  if (isPremium) return <>{children}</>;

  if (!preview) {
    const card = (
      <EmptyState
        icon={icon}
        tone="gold"
        title={title}
        body={description}
        action={<Button title="See Zamevi Plus" onPress={openPaywall} />}
      />
    );
    if (!header) return card;
    return (
      <Screen header={{ variant: 'bar', title }} contentStyle={styles.centered}>
        {card}
      </Screen>
    );
  }

  // A sample of the real feature on gold hills, with the pitch underneath. The sample is decorative: no touches, hidden from screen
  // readers. The "Sample" pill on top (QA F-19) says so, to eyes and to VoiceOver.
  const body = (
    <View>
      <View
        style={styles.previewWrap}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.previewInner}>
          <PremiumPreview kind={preview} />
        </View>
        {/* The sample fades into the page instead of being sliced mid-card. */}
        <Svg style={styles.fade} width="100%" height={FADE_HEIGHT} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="gateFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.background} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height={FADE_HEIGHT} fill="url(#gateFade)" />
        </Svg>
      </View>
      <View style={styles.sampleTag} pointerEvents="none">
        {/* The kit's Pill pins itself left (alignSelf: flex-start); this box centres it (F-19b). */}
        <View testID="sample-pill" style={styles.sampleBox} accessible accessibilityLabel={SAMPLE_A11Y_LABEL} {...sampleRole()}>
          <Pill label="Sample" tone="gold" icon="eye-outline" />
        </View>
      </View>
      <View style={styles.pitch}>
        <View style={[styles.disc, { backgroundColor: colors.surface }, elevation(isDark, 2)]}>
          <DuoIcon name={icon} size={44} shape="goldMid" />
        </View>
        <Text variant="title1" align="center">{title}</Text>
        <Text variant="callout" color="textSecondary" align="center" style={styles.pitchBody}>
          {description}
        </Text>
        <Button title="See Zamevi Plus" fullWidth size="lg" onPress={openPaywall} />
      </View>
    </View>
  );

  if (!header) return body;
  return (
    <Screen header={{ variant: 'bar', title }} hills={{ tone: 'gold', height: 380 }} contentStyle={styles.withPreview}>
      {body}
    </Screen>
  );
}

const PREVIEW_HEIGHT = 300;
/** How much of the sample's bottom fades out into the page. */
const FADE_HEIGHT = 140;
/** What VoiceOver / TalkBack reads for the "Sample" pill over a faded preview. */
export const SAMPLE_A11Y_LABEL = 'Sample preview. Available with Plus';
/**
 * VoiceOver / TalkBack read it as text. On the web a div with only aria-label has
 * no role, and some screen readers skip it: role="img" makes the label announced.
 */
export const sampleRole = () => (Platform.OS === 'web' ? ({ role: 'img' } as const) : ({ accessibilityRole: 'text' } as const));

const styles = StyleSheet.create({
  centered: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: GUTTER, paddingBottom: SPACE.huge },
  withPreview: { paddingHorizontal: GUTTER, paddingTop: SPACE.md },
  previewWrap: { height: PREVIEW_HEIGHT, overflow: 'hidden', borderRadius: RADIUS.xl },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  previewInner: { opacity: 0.85 },
  sampleTag: { position: 'absolute', top: SPACE.sm, left: 0, right: 0, alignItems: 'center' },
  sampleBox: { alignSelf: 'center' },
  disc: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  pitch: { alignItems: 'center', gap: SPACE.sm, marginTop: -SPACE.xl, paddingHorizontal: SPACE.sm },
  pitchBody: { maxWidth: 320, marginBottom: SPACE.md },
});
