import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GUTTER, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { HeaderAction, Screen, Text } from '../ui';

const STEPS = [1, 2, 3] as const;

/** One step of setting up a journal: back button, progress dots, a heading, the fields, and the buttons. */
export function SetupScreen({
  step,
  title,
  body,
  onBack,
  footer,
  children,
}: {
  step: 1 | 2 | 3;
  title: string;
  body: string;
  /** Leave out on the first screen of the flow, where there is nothing to go back to. */
  onBack?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, Platform.OS === 'web' ? SPACE.md : 0);
  return (
    <Screen
      contentStyle={{ paddingTop: SPACE.sm, paddingBottom: footer ? SPACE.xl : insets.bottom + SPACE.xxl }}
      header={null}
      footer={footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + SPACE.lg }]}>{footer}</View> : undefined}
    >
      <View style={[styles.top, { marginTop: top }]}>
        {onBack ? <HeaderAction name="arrow-back" onPress={onBack} accessibilityLabel="Back" /> : null}
        <View
          style={[StyleSheet.absoluteFill, styles.dots]}
          pointerEvents="none"
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Step ${step} of ${STEPS.length}`}
        >
          {STEPS.map((s) => (
            <View
              key={s}
              style={[styles.dot, { width: s === step ? 26 : 12, backgroundColor: s <= step ? colors.action : colors.surfaceTertiary }]}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: SPACE.xs }}>
        <Text variant="title1" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="callout" color="textSecondary">
          {body}
        </Text>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { minHeight: 48, justifyContent: 'center', alignItems: 'flex-start' },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.xs + 2 },
  dot: { height: 8, borderRadius: RADIUS.pill },
  footer: { paddingHorizontal: GUTTER, paddingTop: SPACE.sm, gap: SPACE.xs },
});
