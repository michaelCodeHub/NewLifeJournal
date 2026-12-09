import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, BRAND_GRADIENT } from '../../context/ThemeContext';
import { Text } from './Text';

const MARK_TEAL = require('../../assets/brand/mark-teal.png');
const MARK_WHITE = require('../../assets/brand/mark-white.png');
const LOGO_TEAL = require('../../assets/brand/logo-horizontal-teal.png');
const LOGO_WHITE = require('../../assets/brand/logo-horizontal-white.png');

/** Source artwork ratios (from /BloomAndBump/logo). */
const MARK_RATIO = 693 / 1000;
const LOGO_RATIO = 1126 / 440;

/**
 * The official Zamevi artwork. Always use these instead of re-drawing the
 * logo, so the brand stays exact. Variants pick teal or white for the theme.
 */

/** Silhouette mark only. `tone="auto"` = teal on light, white on dark. */
export function BrandMark({ height = 32, tone = 'auto' }: { height?: number; tone?: 'auto' | 'teal' | 'white' }) {
  const { isDark } = useTheme();
  const white = tone === 'white' || (tone === 'auto' && isDark);
  return (
    <Image
      source={white ? MARK_WHITE : MARK_TEAL}
      style={{ height, width: height * MARK_RATIO }}
      contentFit="contain"
      accessibilityLabel="Zamevi"
    />
  );
}

/** Mark + serif wordmark, side by side. */
export function BrandLogo({ height = 40, tone = 'auto' }: { height?: number; tone?: 'auto' | 'teal' | 'white' }) {
  const { isDark } = useTheme();
  const white = tone === 'white' || (tone === 'auto' && isDark);
  return (
    <Image
      source={white ? LOGO_WHITE : LOGO_TEAL}
      style={{ height, width: height * LOGO_RATIO }}
      contentFit="contain"
      accessibilityLabel="Zamevi"
    />
  );
}

/** The app-icon look: white mark on the brand gradient in a rounded square. */
export function BrandTile({ size = 56, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ width: size, height: size, borderRadius: size * 0.26, overflow: 'hidden' }, style]}>
      <LinearGradient
        colors={BRAND_GRADIENT as unknown as [string, string, ...string[]]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <BrandMark height={size * 0.66} tone="white" />
      </LinearGradient>
    </View>
  );
}

/** Brand gradient surface for hero cards. */
export function BrandGradient({ style, children }: { style?: StyleProp<ViewStyle>; children?: React.ReactNode }) {
  return (
    <LinearGradient
      colors={BRAND_GRADIENT as unknown as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={style}
    >
      {children}
    </LinearGradient>
  );
}

/**
 * The Zamevi wordmark for top bars. Until the Zamevi artwork arrives this is the
 * name set in the kit's type (the old wordmark images show the previous name).
 * When it lands, render the new image here at `height` (keep the label).
 */
export function BrandWordmark({ height = 20, tone = 'auto' }: { height?: number; tone?: 'auto' | 'teal' | 'white' }) {
  const white = tone === 'white';
  return (
    <Text
      variant="largeTitle"
      color="primary"
      accessibilityLabel="Zamevi"
      numberOfLines={1}
      style={[{ fontSize: height, lineHeight: Math.round(height * 1.25) }, white ? { color: '#FFFFFF' } : null]}
    >
      Zamevi
    </Text>
  );
}
