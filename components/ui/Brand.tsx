import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { useTheme } from '../../context/ThemeContext';
import { HEART, HEART_TRANSFORM, LETTERS, Z_LINE, Z_STROKE } from './brandPaths';

/**
 * The official Zamevi artwork, drawn as vectors so it is sharp at every size. Always use
 * these instead of re-drawing the logo. The Z is ink on light and white on dark; only the
 * heart is rose. At 32px and under the heart would blur into the line, so it is left out.
 */

type BrandTone = 'auto' | 'white';
const useInk = (tone: BrandTone) => {
  const { colors } = useTheme();
  return tone === 'white' ? colors.tabBarIcon : colors.textPrimary;
};

const ZMark = ({ ink, heart }: { ink: string; heart?: string }) => (
  <>
    <Path d={Z_LINE} fill="none" stroke={ink} strokeWidth={Z_STROKE} strokeLinecap="round" strokeLinejoin="round" />
    {heart ? (
      <G transform={HEART_TRANSFORM}>
        <Path d={HEART} fill={heart} />
      </G>
    ) : null}
  </>
);

/** The Z with its heart. `tone="auto"` = ink on light, white on dark. */
export function BrandMark({ height = 32, tone = 'auto' }: { height?: number; tone?: BrandTone }) {
  const { colors } = useTheme();
  const ink = useInk(tone);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Zamevi">
      <Svg height={height} width={(height * 70) / 80} viewBox="18 15 70 80">
        <ZMark ink={ink} heart={height > 32 ? colors.primary : undefined} />
      </Svg>
    </View>
  );
}

/** The full name, where the mark is the Z of Zamevi. */
export function BrandLogo({ height = 34, tone = 'auto' }: { height?: number; tone?: BrandTone }) {
  const { colors } = useTheme();
  const ink = useInk(tone);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Zamevi">
      <Svg height={height} width={(height * 359) / 82} viewBox="16 14 359 82">
        <ZMark ink={ink} heart={colors.primary} />
        {LETTERS.map((l) => (
          <G key={l.x} transform={`translate(${l.x} 87.5) scale(0.0996 -0.0996)`}>
            <Path d={l.d} fill={ink} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** The app-icon look: white Z and ink heart on rose, in a rounded square. */
export function BrandTile({ size = 56, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Zamevi"
      style={[
        { width: size, height: size, borderRadius: size * 0.26, overflow: 'hidden', backgroundColor: colors.primary },
        style,
      ]}
    >
      <Svg width={size} height={size} viewBox="-10 -7 125 125">
        <ZMark ink={colors.tabBarIcon} heart={size > 32 ? colors.onRose : undefined} />
      </Svg>
    </View>
  );
}
