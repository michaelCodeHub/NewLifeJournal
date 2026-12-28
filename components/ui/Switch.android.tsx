import React, { useMemo } from 'react';
import { Host, Switch as ComposeSwitch } from '@expo/ui/jetpack-compose';
import { semantics, testID as testIDModifier } from '@expo/ui/jetpack-compose/modifiers';
import { useTheme } from '../../context/ThemeContext';
import type { SwitchProps } from './Switch.types';

export type { SwitchProps } from './Switch.types';

/**
 * Kit Switch — Android: a native Material 3 Switch (Jetpack Compose) via @expo/ui.
 *
 * - Every colour comes from theme tokens; on = `switchOn` track with a
 *   white thumb.
 * - `colorScheme` follows the app's ThemeMode (not only the phone setting).
 * - `accessibilityLabel` becomes the TalkBack content description.
 */
export function Switch({ value, onValueChange, disabled, accessibilityLabel, testID }: SwitchProps) {
  const { colors, isDark, resolvedTheme } = useTheme();

  const switchColors = useMemo(() => {
    const offThumb = isDark ? colors.textSecondary : colors.textMuted;
    return {
      checkedTrackColor: colors.switchOn,
      checkedBorderColor: colors.switchOn,
      checkedThumbColor: colors.tabBarIcon,
      checkedIconColor: colors.switchOn,
      uncheckedTrackColor: colors.surfaceTertiary,
      uncheckedBorderColor: offThumb,
      uncheckedThumbColor: offThumb,
      uncheckedIconColor: colors.surfaceTertiary,
      disabledCheckedTrackColor: colors.greenTint,
      disabledCheckedBorderColor: colors.greenTint,
      disabledCheckedThumbColor: colors.surface,
      disabledCheckedIconColor: colors.greenTint,
      disabledUncheckedTrackColor: colors.surfaceSecondary,
      disabledUncheckedBorderColor: colors.borderStrong,
      disabledUncheckedThumbColor: colors.borderStrong,
      disabledUncheckedIconColor: colors.surfaceSecondary,
    };
  }, [colors, isDark]);

  const modifiers = useMemo(
    () => [
      ...(accessibilityLabel ? [semantics({ contentDescription: accessibilityLabel })] : []),
      ...(testID ? [testIDModifier(testID)] : []),
    ],
    [accessibilityLabel, testID]
  );

  return (
    <Host matchContents colorScheme={resolvedTheme}>
      <ComposeSwitch
        value={value}
        onCheckedChange={onValueChange}
        enabled={!disabled}
        colors={switchColors}
        modifiers={modifiers}
      />
    </Host>
  );
}
