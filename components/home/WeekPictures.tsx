import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { getPregnancyGrowthImage } from '../../constants/pregnancyGrowthImages';
import { getSizeComparisonImage } from '../../constants/sizeComparisonImages';
import { sizeOfPhrase, TOTAL_WEEKS } from '../../lib/journal';
import type { WeekHeroView } from '../../hooks/useWeekHeroView';
import { PressableScale, Skeleton, Text, WeekRing } from '../ui';
import { Icon } from '../ui/Icon';

/**
 * The week's picture (docs/specs/WEEK_HERO_BABY_AND_SIZE.md §6): the ring of 40 weeks
 * with the baby (or the size item) inside, the "Size | Baby" switch and the line under
 * it. Used by Home and the Week page.
 */

/** Before week 3 there's nothing to compare yet; after the birth the hero has its own layout. */
const hasSizeItem = (week: number) => week >= 3 && week <= TOTAL_WEEKS;

/**
 * Whether the switch is offered for this week, and which view actually shows.
 * No size picture for the week (R9), weeks 1–2 and after the birth (R13): Baby only.
 */
export function resolveWeekView(week: number, chosen: WeekHeroView, isCompleted = false) {
  const canSwitch = !isCompleted && hasSizeItem(week) && getSizeComparisonImage(week) !== undefined;
  return { canSwitch, view: canSwitch ? chosen : ('baby' as WeekHeroView) };
}

const usableSize = (babySize?: string) => (babySize && !/not yet/i.test(babySize) ? babySize : undefined);

/** "Week 20 of 40. Your baby is about the size of a banana, 6.5 inches, 10.6 ounces. Opens this week's details." (R10) */
export function weekHeroA11yLabel(week: number, info?: { babySize?: string; babyLength?: string; babyWeight?: string } | null) {
  const parts = [`Week ${week} of ${TOTAL_WEEKS}.`];
  const size = usableSize(info?.babySize);
  if (week < 3) parts.push('Your journey is just beginning.');
  else if (size) {
    const facts = [info?.babyLength, info?.babyWeight].filter((v) => v && v !== 'N/A');
    parts.push(`Your baby is about the size of ${sizeOfPhrase(size).text}${facts.length ? `, ${facts.join(', ')}` : ''}.`);
  }
  parts.push("Opens this week's details.");
  return parts.join(' ');
}

/* ---------------------------------------------------------------- switch */

export function WeekViewSwitch({
  value,
  onChange,
}: {
  value: WeekHeroView;
  onChange: (v: WeekHeroView) => void;
}) {
  const { colors } = useTheme();
  const options: { v: WeekHeroView; label: string; icon: 'nutrition-outline' | 'happy-outline' }[] = [
    { v: 'size', label: 'Size', icon: 'nutrition-outline' },
    { v: 'baby', label: 'Baby', icon: 'happy-outline' },
  ];
  return (
    <View testID="week-view-switch" accessibilityRole="radiogroup" accessibilityLabel="Picture" style={[styles.switch, { backgroundColor: colors.surface }]}>
      {options.map((o) => {
        const on = o.v === value;
        const bg = on ? colors.action : 'transparent';
        const fg = on ? colors.onAction : colors.textSecondary;
        return (
          <PressableScale
            key={o.v}
            scaleTo={0.96}
            haptic="selection"
            onPress={() => onChange(o.v)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${o.label} view`}
            hitSlop={{ top: OPTION_SLOP, bottom: OPTION_SLOP }}
            style={[styles.option, { backgroundColor: bg }]}
          >
            <Icon name={o.icon} size={15} color={fg} />
            <Text variant="calloutMedium" style={{ color: fg }}>
              {o.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

/* -------------------------------------------------------------- pictures */

/** Outer size of the ring. */
export const SIZES = {
  hero: { ring: 268 },
  heroShort: { ring: 220 }, // window ≤ 700 pt tall, e.g. iPhone SE (§6.1)
  heroLargeText: { ring: 232 }, // Dynamic Type XL and up (R10); wins over heroShort
  heroShortLargeText: { ring: 196 }, // both: e.g. 360×640 dp Android at font 1.3 (Rosa, PR #17)
} as const;

/** Window height at or under which the hero is compacted so the week and days to go stay in the first screen (iPhone SE: 667). */
export const SHORT_SCREEN_HEIGHT = 700;
/** Smallest touch target (R6): the switch options reach it with hitSlop. */
export const MIN_TOUCH = 44;
const OPTION_HEIGHT = 32;
const OPTION_SLOP = (MIN_TOUCH - OPTION_HEIGHT) / 2;

/** Weeks 3–6: the item is too small to picture at scale, so the line gets a caption (R4, §6.5). */
export const TINY_CAPTION = 'Tiny! About 1 mm';
export const isTinyWeek = (week: number) => week >= 3 && week <= 6;

/** iOS "XL" text size and up. */
export const LARGE_TEXT_SCALE = 1.1;

/**
 * The ring's size and the gap between the hero's parts, for this window and text size.
 * Short screens and large text get a smaller ring and tighter gaps.
 */
export function heroLayout({ height, fontScale }: { height: number; fontScale: number }) {
  const short = height <= SHORT_SCREEN_HEIGHT;
  const large = fontScale >= LARGE_TEXT_SCALE;
  if (short && large) return { size: SIZES.heroShortLargeText, compact: true, gap: SPACE.sm };
  if (short) return { size: SIZES.heroShort, compact: true, gap: SPACE.md };
  return { size: large ? SIZES.heroLargeText : SIZES.hero, compact: false, gap: SPACE.lg };
}

/** heroLayout for the current window. */
export function useHeroLayout() {
  const { height, fontScale } = useWindowDimensions();
  return heroLayout({ height, fontScale });
}

/** Size|Baby swap and week steps (R8): a 200 ms crossfade inside the one ring. */
export const CROSSFADE_MS = 200;

/**
 * The week's one picture, the size item or the baby, in the ring of 40 weeks. When the
 * view or week changes, the new picture crossfades over the old one (expo-image's
 * cross-dissolve); with Reduce Motion it swaps at once. Decorative: the hero's label
 * and the switch carry everything a screen reader needs.
 */
export function WeekPicture({
  week,
  view,
  entrance = false,
}: {
  week: number;
  /** Already resolved (resolveWeekView): 'size' only when the week has size art. */
  view: WeekHeroView;
  /** Play the "new week" entrance (§6.1). */
  entrance?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const { ring } = useHeroLayout().size;

  const fruit = getSizeComparisonImage(week);
  const source = view === 'size' && fruit !== undefined ? fruit : getPregnancyGrowthImage(week);

  const scale = useSharedValue(1);
  useEffect(() => {
    if (!entrance || reduceMotion) return;
    scale.value = 0.92;
    scale.value = withTiming(1, { duration: 350 });
  }, [entrance, reduceMotion, scale]);
  const ringAnim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const art = Math.round(ring * 0.8);

  return (
    <Animated.View
      style={[styles.ring, { width: ring, height: ring }, ringAnim]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="week-picture-ring"
    >
      <WeekRing week={week} size={ring}>
        <Image
          testID="week-picture"
          source={source}
          style={{ width: art, height: art }}
          contentFit="contain"
          transition={reduceMotion ? 0 : { duration: CROSSFADE_MS, effect: 'cross-dissolve' }}
          accessibilityIgnoresInvertColors
        />
      </WeekRing>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ line */

/**
 * The line under the pictures (R4): "About the size of a **banana**" or "How your
 * baby looks this week". Keeps its height while loading (R12).
 *
 * Until a week has its size picture the size sentence goes under the baby
 * picture, so Home never loses the comparison (R5 removed the Size stat).
 */
export function WeekPictureLine({
  week,
  babySize,
  view,
  canSwitch,
  loading,
}: {
  week: number;
  babySize?: string;
  view: WeekHeroView;
  canSwitch: boolean;
  loading: boolean;
}) {
  const size = usableSize(babySize);

  let content: React.ReactNode;
  if (week < 3) {
    content = (
      <Text variant="headline" align="center" color="textPrimary">
        Your journey is just beginning
      </Text>
    );
  } else if (loading) {
    content = <Skeleton width={180} height={16} />;
  } else if (size && (view === 'size' || !canSwitch)) {
    const { article, noun } = sizeOfPhrase(size);
    content = (
      <>
        <Text variant="body" align="center" color="textSecondary">
          About the size of {article}{' '}
          <Text variant="headline" color="textPrimary">
            {noun}
          </Text>
        </Text>
        {isTinyWeek(week) ? (
          <Text variant="footnote" align="center" color="textSecondary">
            {TINY_CAPTION}
          </Text>
        ) : null}
      </>
    );
  } else {
    content = (
      <Text variant="body" align="center" color="textSecondary">
        How your baby looks this week
      </Text>
    );
  }
  return <View style={styles.line}>{content}</View>;
}

const styles = StyleSheet.create({
  switch: {
    flexDirection: 'row',
    alignSelf: 'center',
    padding: 3,
    borderRadius: RADIUS.pill,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minWidth: 86,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    minHeight: OPTION_HEIGHT,
    borderRadius: RADIUS.pill,
  },
  // alignSelf: centred in any parent (Home's pictures Pressable stretches; it doesn't centre).
  ring: { alignSelf: 'center' },
  line: { minHeight: 22, alignItems: 'center', justifyContent: 'center' },
});
