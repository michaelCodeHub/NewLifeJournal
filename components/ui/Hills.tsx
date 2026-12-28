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
        <Path d={`M0 0H390V${h - 46}C300 ${h + 18} 190 ${h - 96} 0 ${h - 14}Z`} fill={fill} opacity={0.55} />
        <Path d={`M0 0H390V${h - 92}C290 ${h - 20} 150 ${h - 120} 0 ${h - 58}Z`} fill={fill} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  above: { position: 'absolute', left: 0, right: 0, top: -600, height: 601 },
});
