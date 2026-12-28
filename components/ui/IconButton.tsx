import React from 'react';
import { Icon, IconName, containerIconSize } from './Icon';
import { useTheme, elevation, cornerCurveStyle, ThemeColors } from '../../context/ThemeContext';
import { PressableScale } from './PressableScale';
import { View } from 'react-native';

export interface IconButtonProps {
  name: IconName;
  onPress?: () => void;
  accessibilityLabel: string;
  /** `filled` = white with a soft lift (default), `plain` = transparent, `outline` = a line. */
  variant?: 'plain' | 'filled' | 'outline';
  size?: number;
  /** Glyph size. Defaults to ~half the button. */
  iconSize?: number;
  color?: keyof ThemeColors;
  badge?: boolean;
  disabled?: boolean;
}

/** A rounded square, 44pt by default. Smaller ones reach a 44pt touch target with hitSlop. */
export function IconButton({
  name,
  onPress,
  accessibilityLabel,
  variant = 'filled',
  size = 44,
  iconSize,
  color = 'textPrimary',
  badge,
  disabled,
}: IconButtonProps) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      scaleTo={0.92}
      hitSlop={Math.max(0, (44 - size) / 2 + 2)}
      accessibilityLabel={accessibilityLabel}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.36),
        ...cornerCurveStyle(),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: variant === 'plain' ? 'transparent' : colors.surface,
        borderWidth: variant === 'outline' || (variant === 'filled' && isDark) ? 1 : 0,
        borderColor: colors.border,
        opacity: disabled ? 0.4 : 1,
        ...(variant === 'filled' ? elevation(isDark, 1) : null),
      }}
    >
      <Icon name={name} size={iconSize ?? containerIconSize(Math.round(size * 0.46))} color={colors[color]} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: 7,
            right: 7,
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: colors.primary,
            borderWidth: 1.5,
            borderColor: colors.surface,
          }}
        />
      ) : null}
    </PressableScale>
  );
}
