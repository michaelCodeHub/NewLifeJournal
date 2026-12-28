import React from 'react';
import { Switch as RNSwitch } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import type { SwitchProps } from './Switch.types';

export type { SwitchProps } from './Switch.types';

/**
 * Kit Switch — web version (react-native-web Switch).
 * iOS and Android use native controls from @expo/ui: see Switch.ios.tsx / Switch.android.tsx.
 *
 * On = `switchOn` (deep sprout) with a white thumb.
 */
export function Switch({ value, onValueChange, disabled, accessibilityLabel, testID }: SwitchProps) {
  const { colors } = useTheme();
  return (
    <RNSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      trackColor={{ false: colors.textSecondary, true: colors.switchOn }}
      thumbColor="#FFFFFF"
      // react-native-web only: its "on" thumb is its own green unless told otherwise.
      {...({ activeThumbColor: '#FFFFFF' } as object)}
    />
  );
}
