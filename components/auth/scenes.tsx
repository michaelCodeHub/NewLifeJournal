import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { cornerCurveStyle, elevation, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { ILLUSTRATIONS } from '../../constants/illustrations';
import { getPregnancyGrowthImage } from '../../constants/pregnancyGrowthImages';
import { DashRing, DuoIcon, Text, TONES, WeekRing, type IconName, type Tone } from '../ui';

/**
 * The pictures on the first screens. Each scene is drawn on a 390 × 520 board and scaled as
 * a whole, so it keeps its composition on every phone. Decorative: hidden from screen readers.
 */
export const BOARD = { width: 390, height: 520 };

/** Drifts slowly up and down; still with Reduce Motion. */
function Float({ children, delta = 6, seconds = 4 }: { children: React.ReactNode; delta?: number; seconds?: number }) {
  const still = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    y.value = withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [still, seconds, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -delta * y.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Art({ name, x, y, w, ratio = 1 }: { name: keyof typeof ILLUSTRATIONS; x: number; y: number; w: number; ratio?: number }) {
  return (
    <Image
      source={ILLUSTRATIONS[name]}
      style={{ position: 'absolute', left: x, top: y, width: w, height: w * ratio }}
      contentFit="contain"
      accessibilityIgnoresInvertColors
    />
  );
}
const CLOUD = 188 / 420;

function Glow({ x, y, r, opacity }: { x: number; y: number; r: number; opacity: number }) {
  const { colors } = useTheme();
  return <View style={{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: colors.surface, opacity }} />;
}

/** A dotted string from the top of the screen down to something hanging on it. */
function Hanging({ name, x, y, size }: { name: 'heart' | 'star'; x: number; y: number; size: number }) {
  const { colors } = useTheme();
  return (
    <>
      <View style={{ position: 'absolute', left: x - 0.75, top: -200, height: y + 203, borderLeftWidth: 1.5, borderStyle: 'dashed', borderColor: colors.textPrimary, opacity: 0.35 }} />
      <Art name={name} x={x - size / 2} y={y} w={size} />
    </>
  );
}

/** A tilted, floating card. */
function Tilted({ x, y, w, turn, color, children, seconds }: { x: number; y: number; w: number; turn: number; color: string; children: React.ReactNode; seconds?: number }) {
  const { isDark } = useTheme();
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: w, transform: [{ rotate: `${turn}deg` }] }}>
      <Float seconds={seconds}>
        <View style={[{ borderRadius: RADIUS.xxl, backgroundColor: color, ...cornerCurveStyle() }, elevation(isDark, 2)]}>{children}</View>
      </Float>
    </View>
  );
}

function Mini({ icon, tone, value, label }: { icon: IconName; tone: Tone; value: string; label: string }) {
  return (
    <View style={styles.mini}>
      <DuoIcon name={icon} size={38} shape={TONES[tone].mid} />
      <View>
        <Text variant="headline">{value}</Text>
        <Text variant="footnote" color={TONES[tone].fg}>
          {label}
        </Text>
      </View>
    </View>
  );
}

function Tag({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <Text variant="bodyMedium" align="center" style={{ color: colors.tabBarIcon, paddingVertical: 14, paddingHorizontal: SPACE.lg }}>
      {label}
    </Text>
  );
}

function MoonScene() {
  return (
    <>
      <Glow x={200} y={270} r={172} opacity={0.38} />
      <Glow x={200} y={270} r={138} opacity={0.42} />
      <Hanging name="heart" x={50} y={140} size={46} />
      <Hanging name="star" x={338} y={118} size={52} />
      <Art name="spark" x={93} y={257} w={22} />
      <Art name="spark" x={339} y={249} w={26} />
      <Art name="spark" x={32} y={314} w={17} />
      <View style={{ position: 'absolute', left: 52, top: 122 }}>
        <Float delta={8} seconds={5}>
          <Image source={ILLUSTRATIONS.moonBaby} style={{ width: 292, height: 293 }} contentFit="contain" accessibilityIgnoresInvertColors />
        </Float>
      </View>
      <Art name="cloud" x={262} y={374} w={126} ratio={CLOUD} />
      <Art name="cloud" x={-10} y={358} w={120} ratio={CLOUD} />
    </>
  );
}

function WeekScene() {
  const { colors } = useTheme();
  return (
    <>
      <Art name="spark" x={35} y={139} w={22} />
      <Art name="spark" x={338} y={90} w={24} />
      <Tilted x={100} y={138} w={190} turn={-4} color={colors.surface} seconds={5}>
        <View style={styles.main}>
          <WeekRing week={24} size={164} track={colors.surfaceTertiary}>
            <Image source={getPregnancyGrowthImage(24)} style={{ width: 134, height: 134 }} contentFit="contain" accessibilityIgnoresInvertColors />
          </WeekRing>
          <Text variant="title2">Week 24</Text>
        </View>
      </Tilted>
      <Tilted x={262} y={120} w={116} turn={8} color={colors.greenTint}>
        <Mini icon="ruler" tone="green" value="30 cm" label="head to heel" />
      </Tilted>
      <Tilted x={14} y={292} w={118} turn={-8} color={colors.plumTint}>
        <Mini icon="sparkles-outline" tone="plum" value="Ask" label="day or night" />
      </Tilted>
      <Tilted x={190} y={398} w={166} turn={4} color={colors.tabBar}>
        <Tag label="112 days to go" />
      </Tilted>
    </>
  );
}

const DAY: (Tone | null)[] = Array.from({ length: 24 }, (_, i) =>
  [0, 1, 2, 5, 6, 9, 10, 18, 19, 21, 22].includes(i) ? 'plum' : [3, 7, 12, 16, 20, 23].includes(i) ? 'orange' : [4, 8, 14].includes(i) ? 'blue' : null
);

function BabyScene() {
  const { colors } = useTheme();
  return (
    <>
      <Art name="spark" x={36} y={148} w={24} />
      <Art name="cloud" x={-26} y={192} w={96} ratio={CLOUD} />
      <Art name="cloud" x={300} y={166} w={108} ratio={CLOUD} />
      <Tilted x={100} y={138} w={190} turn={4} color={colors.surface} seconds={5}>
        <View style={styles.main}>
          <DashRing tones={DAY} size={164} width={16} track={colors.surfaceTertiary}>
            <Image source={ILLUSTRATIONS.newborn} style={{ width: 96, height: 104 }} contentFit="contain" accessibilityIgnoresInvertColors />
          </DashRing>
          <Text variant="title2">Day 14</Text>
        </View>
      </Tilted>
      <Tilted x={262} y={214} w={118} turn={8} color={colors.orangeTint}>
        <Mini icon="milk" tone="orange" value="1h 5m" label="since a feed" />
      </Tilted>
      <Tilted x={14} y={276} w={118} turn={-8} color={colors.plumTint}>
        <Mini icon="moon-outline" tone="plum" value="2h 10m" label="last nap" />
      </Tilted>
      <Tilted x={178} y={398} w={150} turn={-4} color={colors.tabBar}>
        <Tag label="3.5 kg today" />
      </Tilted>
    </>
  );
}

const SCENES = { moon: MoonScene, week: WeekScene, baby: BabyScene } as const;

/** A welcome picture, scaled to fit `width` × `height` and centred. */
export function WelcomeScene({ name, width, height }: { name: keyof typeof SCENES; width: number; height: number }) {
  const Drawing = SCENES[name];
  const k = Math.min(width / BOARD.width, height / (BOARD.height - 30));
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        position: 'absolute',
        width: BOARD.width,
        height: BOARD.height,
        left: (width - BOARD.width * k) / 2,
        top: height - (BOARD.height - 20) * k,
        transform: [{ scale: k }],
        transformOrigin: '0 0',
      }}
    >
      <Drawing />
    </View>
  );
}

/** Top of the sign in / create account screen. */
export function AuthScene() {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.auth}>
      <Glow x={164} y={150} r={150} opacity={0.34} />
      <Glow x={164} y={150} r={112} opacity={0.4} />
      <Art name="spark" x={66} y={50} w={20} />
      <Art name="spark" x={228} y={36} w={24} />
      <Art name="cloud" x={176} y={206} w={96} ratio={CLOUD} />
      <Art name="cloud" x={22} y={214} w={84} ratio={CLOUD} />
      <View style={{ position: 'absolute', left: 66, top: 62 }}>
        <Float>
          <Image source={ILLUSTRATIONS.moonBaby} style={{ width: 196, height: 197 }} contentFit="contain" accessibilityIgnoresInvertColors />
        </Float>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mini: { padding: 14, gap: 6 },
  main: { alignItems: 'center', gap: SPACE.sm, paddingTop: SPACE.lg, paddingBottom: SPACE.lg + 2 },
  auth: { position: 'absolute', right: 0, bottom: 0, width: 270, height: 300 },
});
