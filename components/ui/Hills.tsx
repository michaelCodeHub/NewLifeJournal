import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { TONES, type Tone } from './Surfaces';

/**
 * Two soft hills behind the top of a screen, in the colour of the stage or the feature:
 * first trimester green, second rose, third orange, baby blue, Ask plum. Decorative.
 * Put it first inside a scrolling body: it sits behind the content and scrolls with it.
 */
export function Hills({ tone, height }: { tone: Tone; height: number }) {
  const { colors } = useTheme();
  const fill = colors[TONES[tone].bg];
  const h = height;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height: h }]}>
      {/* Pulling the page down on iOS shows the same colour, not a gap. */}
      <View style={[styles.above, { backgroundColor: fill }]} />
      <Svg width="100%" height={h} viewBox={`0 0 390 ${h}`} preserveAspectRatio="none">
        {/* One gentle S-wave, with a lighter band that follows it exactly (same curve, lower), so the two move together. */}
        <Path d={wave(h - 30)} fill={fill} opacity={0.45} />
        <Path d={wave(h - 58)} fill={fill} />
      </Svg>
    </View>
  );
}

/** The page-wide shape down to a smooth S-curve whose ends sit at `y` (in a 390-wide box). */
const wave = (y: number) => `M0 0H390V${y}C300 ${y + 34} 110 ${y - 40} 0 ${y}Z`;

const styles = StyleSheet.create({
  above: { position: 'absolute', left: 0, right: 0, top: -600, height: 601 },
});
