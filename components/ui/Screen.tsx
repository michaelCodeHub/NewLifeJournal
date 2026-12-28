import React, { createContext, useContext, useEffect } from 'react';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, FONT, cornerCurveStyle, elevation, GUTTER, SPACE, TAB_BAR_CLEARANCE, kit } from '../../context/ThemeContext';
import { Text } from './Text';
import OfflineBanner from './OfflineBanner';
import { EmptyState, type Tone } from './Surfaces';
import { Hills } from './Hills';
import { Icon, IconName } from './Icon';

/** Every tab root shares this exact top bar height, so switching tabs never moves the top of the screen. */
export const TAB_HEADER_HEIGHT = 72;

/** Bottom padding that lets a tab screen's last item scroll clear of the floating bar. */
export function useTabBarClearance() {
  return useSafeAreaInsets().bottom + TAB_BAR_CLEARANCE;
}

/** Header buttons are circles: on tab screens and pushed ones alike. Set by Header. */
const HeaderShapeContext = createContext<'round' | 'square'>('round');

/**
 * Header button: a softly lifted 44pt circle. Used for back (a slim chevron), add, share,
 * bell… on every header.
 */
/**
 * How a round header button stands off the page. iOS / web: the soft shadow. Android: a
 * hairline edge, because an elevation shadow keeps drawing while the screen fades out on
 * Back and shows as a dark circle.
 */
export function headerButtonLift(isDark: boolean, border: string): ViewStyle {
  if (isDark) return { borderWidth: 1, borderColor: border };
  if (Platform.OS === 'android') return { borderWidth: StyleSheet.hairlineWidth, borderColor: border };
  return elevation(false, 1);
}

export function HeaderAction({
  name,
  onPress,
  accessibilityLabel,
}: {
  name: IconName;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const { colors, isDark } = useTheme();
  const { actionSize: size, actionRadius } = kit().header;
  const round = useContext(HeaderShapeContext) === 'round';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.action,
        cornerCurveStyle(),
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : actionRadius,
          backgroundColor: colors.surface,
          opacity: pressed ? 0.6 : 1,
        },
        headerButtonLift(isDark, colors.border),
      ]}
    >
      <Icon name={name} size={20} color={colors.textPrimary} />
    </Pressable>
  );
}

/* ---------------------------------------------------------------- Header */

/**
 * The scroll position of the Screen a Header sits in (iOS collapsing titles).
 * Provided by <Screen> for its own scroll view; null elsewhere (the header then
 * simply stays large).
 */
const HeaderScrollContext = createContext<SharedValue<number> | null>(null);

/** How far you scroll before the large title has gone and the small one is in (iOS). */
const COLLAPSE = { fadeLargeBy: 24, compactFrom: 16, compactBy: 32 } as const;

export interface HeaderProps {
  title: string;
  subtitle?: string;
  /** Large = tab root (big title). Bar = pushed screen (back button + compact title). */
  variant?: 'large' | 'bar';
  right?: React.ReactNode;
  /** Large variant only: a light first part of the title ("Hello, " + "Maya"). */
  lead?: string;
  /** No background, for a header over hills. Set by Screen. */
  clear?: boolean;
  onBack?: () => void;
  /** Bar variant: hide the back button (first screen of a flow, nothing to go back to). */
  hideBack?: boolean;
}

export function Header({ title, variant = 'large', right, lead, clear, onBack, hideBack }: HeaderProps) {
  const { colors } = useTheme();
  const k = kit().header;
  // iOS: large tab titles collapse into a small centred title as the screen scrolls.
  const ctxScroll = useContext(HeaderScrollContext);
  const zero = useSharedValue(0);
  const scrollY = ctxScroll ?? zero;
  const collapses = k.collapse && !!ctxScroll && variant !== 'bar';
  const largeStyle = useAnimatedStyle(() =>
    collapses
      ? {
          opacity: interpolate(scrollY.value, [0, COLLAPSE.fadeLargeBy], [1, 0], Extrapolation.CLAMP),
          transform: [{ translateY: interpolate(scrollY.value, [0, COLLAPSE.fadeLargeBy], [0, -6], Extrapolation.CLAMP) }],
        }
      : {}
  );
  const compactStyle = useAnimatedStyle(() => ({
    opacity: collapses
      ? interpolate(scrollY.value, [COLLAPSE.compactFrom, COLLAPSE.compactBy], [0, 1], Extrapolation.CLAMP)
      : 0,
  }));
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const top = Math.max(insets.top, Platform.OS === 'web' ? SPACE.md : 0);

  if (variant === 'bar') {
    // Fallback: the entry route, which AuthGate sends to the right mode's Home.
    const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
    // Pushed screen: back on the left, the title centred on the bar whatever is on either side.
    return (
      <HeaderShapeContext.Provider value="round">
        <View style={[{ paddingTop: top }, clear ? null : { backgroundColor: colors.background }]}>
          <View style={[styles.bar, { height: k.barHeight }]}>
            <View style={[StyleSheet.absoluteFill, styles.centerTitle]} pointerEvents="none">
              <Text variant={k.barTitle} numberOfLines={1} accessibilityRole="header">
                {title}
              </Text>
            </View>
            {hideBack ? null : <HeaderAction name={k.backIcon} onPress={back} accessibilityLabel="Back" />}
            <View style={{ flex: 1 }} />
            {right ? <View style={styles.right}>{right}</View> : null}
          </View>
          <OfflineBanner />
        </View>
      </HeaderShapeContext.Provider>
    );
  }

  const largeTitle = (
    <View style={{ flex: 1 }}>
      <Text variant={lead ? 'title1' : 'largeTitle'} numberOfLines={1} adjustsFontSizeToFit={!!lead} accessibilityRole="header">
        {lead ? (
          <Text variant="title1" style={{ fontFamily: FONT.light }}>
            {lead}
          </Text>
        ) : null}
        {title}
      </Text>
    </View>
  );

  // Tab root: one fixed block, same height on every tab. Title left, round buttons right.
  return (
    <HeaderShapeContext.Provider value="round">
      <View style={[{ paddingTop: top }, clear ? null : { backgroundColor: colors.background }]}>
        <View style={styles.large}>
          {collapses ? (
            <Animated.View
              style={[styles.compact, { borderBottomColor: colors.border }, compactStyle]}
              pointerEvents="none"
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Text variant="title2" numberOfLines={1}>
                {title}
              </Text>
            </Animated.View>
          ) : null}
          {collapses ? <Animated.View style={[styles.largeTitleWrap, largeStyle]}>{largeTitle}</Animated.View> : largeTitle}
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
        <OfflineBanner />
      </View>
    </HeaderShapeContext.Provider>
  );
}

/* ---------------------------------------------------------------- Screen */

/**
 * Fades the body in once, when the screen first mounts (a soft rise, 220 ms).
 * Screens show <ScreenState loading /> until their data is ready, so this turns
 * "loading -> content" into a gentle reveal instead of a hard pop. It never
 * replays on data updates, and is off when the OS asks for reduced motion.
 */
function useFirstReveal(enabled: boolean) {
  const reduce = useReducedMotion();
  const animate = enabled && !reduce;
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) p.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 6 }] }));
}

export interface ScreenProps {
  header?: HeaderProps | null;
  /** Scrollable body (default). Pass false for screens that manage their own list. */
  scroll?: boolean;
  /** Padding and gap for the body. */
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Fixed element under the scroll area (e.g. a composer or save bar). */
  footer?: React.ReactNode;
  scrollProps?: ScrollViewProps;
  /**
   * Coloured hills behind the top. The header then has no background and
   * scrolls with the page; with scroll={false} both stay put behind the screen's own list. */
  hills?: { tone: Tone; height: number };
  children?: React.ReactNode;
}

/**
 * Standard screen scaffold: themed canvas, safe areas, consistent gutters and
 * vertical rhythm. Tab screens use the large header and clear the floating bar; pushed
 * screens use `bar`.
 */
export function Screen({ header, scroll = true, contentStyle, refreshing, onRefresh, footer, scrollProps, hills, children }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const isBar = header?.variant === 'bar';
  // Pushed screens already slide in; only tab roots and other un-barred screens fade.
  const reveal = useFirstReveal(!isBar);
  // Drives the iOS collapsing title (kit().header.collapse); harmless elsewhere.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  // Android (edge-to-edge): the window doesn't resize for the keyboard, so pad for it here.
  const Root = scroll && Platform.OS === 'android' ? KeyboardAvoidingView : View;
  const rootProps = Root === KeyboardAvoidingView ? { behavior: 'padding' as const } : {};

  return (
    <Root {...rootProps} style={[styles.root, { backgroundColor: colors.background }]}>
      {hills && !scroll ? <Hills {...hills} /> : null}
      {header && !(hills && scroll) ? (
        <HeaderScrollContext.Provider value={scroll ? scrollY : null}>
          <Header {...header} clear={!!hills} />
        </HeaderScrollContext.Provider>
      ) : null}
      {scroll ? (
        <Animated.ScrollView
          // iOS: the scroll view insets itself for the keyboard and keeps the focused field visible.
          automaticallyAdjustKeyboardInsets
          {...scrollProps}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={[{ flex: 1 }, reveal]}
          contentContainerStyle={[
            styles.body,
            { paddingTop: isBar ? SPACE.md : SPACE.sm, paddingBottom: isBar ? insets.bottom + SPACE.xxxl : tabClearance },
            hills ? { paddingTop: 0 } : null,
            contentStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={!!refreshing}
                onRefresh={() => {
                  haptics.light(); // the tick iOS gives when a pull-to-refresh triggers
                  onRefresh();
                }}
                tintColor={colors.textMuted}
              />
            ) : undefined
          }
        >
          {hills ? <Hills {...hills} /> : null}
          {hills && header ? (
            <View style={styles.headerInBody}>
              <Header {...header} clear />
            </View>
          ) : null}
          {children}
        </Animated.ScrollView>
      ) : (
        <Animated.View style={[{ flex: 1 }, reveal]}>{children}</Animated.View>
      )}
      {footer}
    </Root>
  );
}

/** Full-screen loading / no-pregnancy / error state, sharing the same canvas. */
export function ScreenState({
  loading,
  title,
  body,
  icon = 'alert-circle-outline',
  action,
}: {
  loading?: boolean;
  title?: string;
  body?: string;
  icon?: React.ComponentProps<typeof EmptyState>['icon'];
  action?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, styles.center, { backgroundColor: colors.background }]}>
      {loading ? (
        <ActivityIndicator testID="screen-loading" color={colors.textMuted} />
      ) : (
        <EmptyState icon={icon} title={title ?? 'Something went wrong'} body={body} action={action} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: GUTTER, gap: SPACE.xxl },
  // The header brings its own gutter.
  headerInBody: { marginHorizontal: -GUTTER, marginBottom: -SPACE.md },
  large: {
    height: TAB_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: GUTTER,
  },
  right: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm + 2 },
  action: { alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingHorizontal: GUTTER },
  // iOS: the large title in an animated box (it fades and lifts as the screen scrolls).
  largeTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  // The title is centred across the whole bar, clear of the back button and actions.
  centerTitle: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 72 },
  // iOS collapsed tab title: a 44pt strip at the bottom of the header, with a hairline under it.
  compact: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 72,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
