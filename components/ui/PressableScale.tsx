import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { ariaFromState } from '../../lib/a11y';
import { kit, useTheme } from '../../context/ThemeContext';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** How far to shrink when pressed. 0.97 for cards, 0.94 for small buttons. */
  scaleTo?: number;
  /** Fire a light haptic on press. Default true. */
  haptic?: boolean | 'light' | 'medium' | 'selection';
  children?: React.ReactNode;
}

/**
 * Pressable with a quick, springy scale + slight dim, running on the UI thread.
 * This replaces TouchableOpacity everywhere so every tap feels the same.
 *
 * iOS (kit().touch === 'highlight'): the control dims while pressed and doesn't shrink,
 * like UIKit buttons and cells.
 *
 * Ripple (kit().touch === 'ripple', currently unused): a Material ripple in `colors.ripple` instead of
 * the scale + dim, clipped to the pressable's corners. Pass `android_ripple` to
 * override it (e.g. Button uses `colors.rippleOnPrimary` on filled buttons).
 */
export function PressableScale({
  scaleTo = 0.97,
  haptic = true,
  style,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  children,
  android_ripple,
  ...rest
}: PressableScaleProps) {
  const { colors } = useTheme();
  const touch = kit().touch;
  const ripple = touch === 'ripple';
  const highlight = touch === 'highlight';
  const pressed = useSharedValue(0);
  const a11yState = { disabled: !!disabled, ...(rest.accessibilityState ?? {}) };

  const animatedStyle = useAnimatedStyle(() =>
    highlight
      ? { opacity: 1 - 0.45 * pressed.value }
      : {
          transform: [{ scale: 1 - (1 - scaleTo) * pressed.value }],
          opacity: 1 - 0.08 * pressed.value,
        }
  );

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityRole={rest.accessibilityRole ?? 'button'}
      accessibilityState={a11yState}
      {...ariaFromState(a11yState)}
      android_ripple={ripple ? (android_ripple ?? { color: colors.ripple }) : android_ripple}
      onPressIn={(e) => {
        // iOS highlights at once; scale eases in.
        if (!ripple) pressed.value = withTiming(1, { duration: highlight ? 0 : 90 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!ripple)
          pressed.value = highlight
            ? withTiming(0, { duration: 220 }) // iOS fades the highlight out
            : withSpring(0, { damping: 18, stiffness: 320, mass: 0.6 });
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) {
          if (haptic === 'medium') haptics.medium();
          else if (haptic === 'selection') haptics.selection();
          else haptics.light();
        }
        onPress?.(e);
      }}
      style={ripple ? [style, RIPPLE_CLIP] : [style, animatedStyle]}
    >
      {children}
    </AnimatedPressable>
  );
}

/** The ripple is drawn inside the view; clip it to rounded corners. */
const RIPPLE_CLIP: ViewStyle = { overflow: 'hidden' };
