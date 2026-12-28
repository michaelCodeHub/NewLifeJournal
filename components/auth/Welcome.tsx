import React, { useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, GUTTER, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { BrandLogo, Hills, Icon, PressableScale, Text, type Tone } from '../ui';
import { WelcomeScene } from './scenes';

const SLIDES: { scene: 'moon' | 'week' | 'baby'; tone: Tone; light: string; bold: string; body: string }[] = [
  { scene: 'moon', tone: 'rose', light: 'Every little moment,', bold: 'held close', body: 'Your visits, symptoms and kicks, kept safe week by week.' },
  { scene: 'week', tone: 'orange', light: 'Know what', bold: 'this week brings', body: 'See how your baby is growing, and ask anything you like.' },
  { scene: 'baby', tone: 'blue', light: 'Still here', bold: 'after the birth', body: 'Feeds, sleep, diapers and growth, in the same journal.' },
];

/** The first screen: three pictures to swipe through, then Get started or Sign in. */
export function Welcome({ onGetStarted, onSignIn }: { onGetStarted: () => void; onSignIn: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Web shows the app in a phone-width column (app/_layout.tsx).
  const width = Math.min(window.width, 480);
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const pictureHeight = Math.max(240, Math.min(560, window.height - insets.top - insets.bottom - TEXT_AND_BUTTONS * Math.max(1, window.fontScale)));

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== page && SLIDES[next]) setPage(next);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + SPACE.lg }}
      bounces={false}
      showsVerticalScrollIndicator={false}
    >
      <View>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          accessibilityLabel="About Zamevi"
        >
          {SLIDES.map((s) => (
            <View key={s.scene} style={{ width }}>
              <View style={{ height: pictureHeight + insets.top }}>
                <Hills tone={s.tone} height={pictureHeight + insets.top} />
                <WelcomeScene name={s.scene} width={width} height={pictureHeight + insets.top} />
              </View>
              <View style={styles.text}>
                <Text variant="display" align="center" accessibilityRole="header">
                  <Text variant="display" style={{ fontFamily: FONT.light }}>
                    {s.light + '\n'}
                  </Text>
                  {s.bold}
                </Text>
                <Text variant="body" color="textSecondary" align="center" style={{ maxWidth: 300 }}>
                  {s.body}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>
        <View style={[styles.logo, { top: insets.top + SPACE.md }]} pointerEvents="none">
          <BrandLogo height={34} />
        </View>
      </View>

      <View style={styles.bottom}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <Pressable
              key={s.scene}
              onPress={() => {
                pager.current?.scrollTo({ x: i * width, animated: true });
                setPage(i);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Slide ${i + 1} of ${SLIDES.length}`}
              accessibilityState={{ selected: i === page }}
              style={styles.dotTouch}
            >
              <View style={[styles.dot, { width: i === page ? 26 : 8, backgroundColor: i === page ? colors.primary : colors.borderStrong }]} />
            </Pressable>
          ))}
        </View>
        <PressableScale onPress={onGetStarted} haptic="medium" accessibilityLabel="Get started" style={[styles.start, { backgroundColor: colors.action }]}>
          <Text variant="buttonLarge" color="onAction" style={{ flex: 1, fontSize: 18, lineHeight: 24 }}>
            Get started
          </Text>
          <View style={[styles.arrow, { backgroundColor: colors.primary }]}>
            <Icon name="arrow-back" size={24} color={colors.onRose} style={{ transform: [{ scaleX: -1 }] }} />
          </View>
        </PressableScale>
        <View style={styles.signin}>
          <Text variant="callout" color="textSecondary">
            Already have an account?
          </Text>
          <PressableScale onPress={onSignIn} scaleTo={0.97} hitSlop={{ top: 12, bottom: 12, left: 2, right: 12 }} accessibilityLabel="Sign in">
            <Text variant="calloutMedium" color="primaryDark">
              Sign in
            </Text>
          </PressableScale>
        </View>
      </View>
    </ScrollView>
  );
}

/** Room the headline, dots and buttons need under the picture. */
const TEXT_AND_BUTTONS = 316;

const styles = StyleSheet.create({
  logo: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  text: { alignItems: 'center', gap: SPACE.sm, paddingHorizontal: GUTTER, minHeight: 124 },
  bottom: { marginTop: 'auto', paddingHorizontal: GUTTER, alignItems: 'center' },
  dots: { flexDirection: 'row' },
  dotTouch: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { height: 8, borderRadius: 4 },
  start: {
    alignSelf: 'stretch',
    height: 64,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: SPACE.xxl + 4,
    paddingRight: SPACE.sm,
  },
  arrow: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  signin: { flexDirection: 'row', gap: SPACE.xs + 2, alignItems: 'center', paddingTop: SPACE.lg },
});
