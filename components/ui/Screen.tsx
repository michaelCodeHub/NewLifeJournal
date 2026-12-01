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
import { useTheme, GUTTER, RADIUS, SPACE, kit } from '../../context/ThemeContext';
import { Text } from './Text';
import OfflineBanner from './OfflineBanner';
import { IconButton } from './IconButton';
import { EmptyState } from './Surfaces';
import { PressableScale } from './PressableScale';
import { Icon, IconName } from './Icon';
import { BrandMark, BrandWordmark } from './Brand';

/** Every tab root shares this exact top bar height, so switching tabs never moves the top of the screen. */
export const TAB_HEADER_HEIGHT = 64;

/**
 * Header icon button, Linear-style: a plain line icon with no fill or border.
 * A soft rounded square appears only while pressed. Used for back, add, bell,
 * calendar… on every header, so they all line up with the title.
 */
export function HeaderAction({
  name,
  onPress,
  accessibilityLabel,
  muted = true,
}: {
  name: IconName;
  onPress: () => void;
  accessibilityLabel: string;
  /** Secondary colour (default). Back uses the primary text colour. */
  muted?: boolean;
}) {
  const { colors } = useTheme();
  const k = kit();
  const ripple = k.touch === 'ripple';
  const size = k.header.actionSize;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Android: a round Material icon button (40dp) with a ripple; elsewhere the soft square.
      android_ripple={ripple ? { color: colors.ripple, borderless: true, radius: size / 2 } : undefined}
      style={({ pressed }) => [
        styles.action,
        size !== 32 ? { width: size, height: size, borderRadius: k.header.actionRadius } : null,
        pressed && !ripple ? { backgroundColor: colors.surfaceSecondary } : null,
      ]}
    >
      <Icon name={name} size={20} color={muted ? colors.textSecondary : colors.textPrimary} />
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
  /** Large variant only: small line above the title. */
  eyebrow?: string;
  /** Large variant only: show the Bloom & Bump logo instead of the title text (Home). */
  brand?: boolean;
  onBack?: () => void;
  /** Bar variant: hide the back button (first screen of a flow, nothing to go back to). */
  hideBack?: boolean;
}

export function Header({ title, variant = 'large', right, eyebrow, brand, onBack, hideBack }: HeaderProps) {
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
  // Larger action buttons (Android 40dp) pull further out so the glyphs stay on the gutter.
  const pull = (k.actionSize - 32) / 2;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  if (variant === 'bar') {
    // Fallback: the entry route, which AuthGate sends to the right mode's Home.
    const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
    // Inner page: round back button, title left-aligned beside it, round actions
    // right. No divider: same calm, open look as the tab headers.
    return (
      <View style={{ paddingTop: Math.max(insets.top, Platform.OS === 'web' ? SPACE.md : 0), backgroundColor: colors.background }}>
        <View style={[styles.bar, k.barHeight !== 52 ? { height: k.barHeight } : null]}>
          {hideBack ? null : (
            <View style={[styles.back, pull ? { marginLeft: -8 - pull } : null]}>
              <HeaderAction name={k.backIcon} onPress={back} accessibilityLabel="Back" muted={false} />
            </View>
          )}
          {k.barTitleAlign === 'center' ? (
            <>
              {/* iOS: the title is centred on the bar, whatever is on either side. */}
              <View style={[StyleSheet.absoluteFill, styles.centerTitle]} pointerEvents="none">
                <Text variant={k.barTitle} numberOfLines={1} accessibilityRole="header">
                  {title}
                </Text>
              </View>
              <View style={{ flex: 1 }} />
            </>
          ) : (
            <Text variant={k.barTitle} numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </Text>
          )}
          {right ? <View style={[styles.largeRight, pull ? { marginRight: -6 - pull } : null]}>{right}</View> : null}
        </View>
        <OfflineBanner />
      </View>
    );
  }

  const largeTitle = brand ? (
    <View style={styles.brand} accessibilityRole="header" accessibilityLabel={title}>
      <BrandMark height={30} />
      <BrandWordmark height={21} />
    </View>
  ) : (
    <View style={{ flex: 1 }}>
      {eyebrow ? (
        <Text variant="footnote" color="textMuted" numberOfLines={1}>
          {eyebrow}
        </Text>
      ) : null}
      <Text variant="largeTitle" numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );

  // Tab root: one fixed block, same height on every tab, titles on a shared baseline.
  // Bold title left, optional small eyebrow above it, round actions right.
  return (
    <View style={{ paddingTop: Math.max(insets.top, Platform.OS === 'web' ? SPACE.md : 0), backgroundColor: colors.background }}>
      <View style={styles.large}>
        {collapses ? (
          <>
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
          </>
        ) : null}
        {collapses ? (
          <Animated.View style={[styles.largeTitleWrap, largeStyle]}>{largeTitle}</Animated.View>
        ) : (
          largeTitle
        )}
        {right ? <View style={[styles.largeRight, pull ? { marginRight: -6 - pull } : null]}>{right}</View> : null}
      </View>
      <OfflineBanner />
    </View>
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
  children?: React.ReactNode;
}

/**
 * Standard screen scaffold: themed canvas, safe areas, consistent gutters and
 * vertical rhythm. Tab screens use the large header; pushed screens use `bar`.
 */
export function Screen({ header, scroll = true, contentStyle, refreshing, onRefresh, footer, scrollProps, children }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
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
      {header ? (
        <HeaderScrollContext.Provider value={scroll ? scrollY : null}>
          <Header {...header} />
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
            { paddingTop: header && !isBar ? SPACE.sm : 0, paddingBottom: (isBar ? insets.bottom : 0) + SPACE.xxxl },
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
  large: {
    height: TAB_HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACE.md,
    paddingHorizontal: GUTTER,
    paddingBottom: SPACE.sm,
  },
  // Icons sit on the title's centre line; the last one's glyph lines up with the gutter.
  largeRight: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xxs, marginRight: -6 },
  action: { width: 32, height: 32, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
  bar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    paddingHorizontal: GUTTER,
  },
  // Pull the back icon's padding back so the chevron sits on the gutter line.
  back: { marginLeft: -8 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingBottom: 2 },
  // iOS: the large title in an animated box (it fades and lifts as the screen scrolls).
  largeTitleWrap: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  // iOS bar: title centred across the whole bar, clear of the back button and actions.
  centerTitle: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 64 },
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
