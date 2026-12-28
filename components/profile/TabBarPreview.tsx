import React from 'react';
import { StyleSheet, View } from 'react-native';
import { RADIUS, SPACE, Theme, useTheme, useThemedStyles } from '../../context/ThemeContext';
import { Text } from '../ui';
import { Icon } from '../ui/Icon';
import type { SlotItem } from '../../constants/tabBar';

/**
 * A picture of the bottom bar with labels (the real bar is icons only), for the
 * Bottom bar screen and its Plus preview (QA F-05 §4). Decorative: screen readers
 * get the same information from the "Second tab" / "Third tab" rows.
 */
export function TabBarPreview({ slots }: { slots: [SlotItem, SlotItem] }) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const items = [
    { key: 'home', label: 'Home', icon: 'home-outline' as const, chosen: false },
    ...slots.map((s) => ({ key: s.id, label: s.title, icon: s.icon, chosen: true })),
    { key: 'chat', label: 'Ask', icon: 'sparkles-outline' as const, chosen: false },
    { key: 'tools', label: 'Tools', icon: 'grid-outline' as const, chosen: false },
  ];
  return (
    <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((i) => (
        <View key={i.key} style={styles.item} testID={`bar-preview-${i.key}`}>
          <View style={[styles.icon, i.chosen && { backgroundColor: colors.primary }]}>
            <Icon name={i.icon} size={22} color={i.chosen ? colors.onRose : colors.tabBarIcon} />
          </View>
          <Text variant="caption" color="tabBarIcon" numberOfLines={1} adjustsFontSizeToFit align="center">
            {i.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: 'row',
      paddingVertical: SPACE.md,
      paddingHorizontal: SPACE.sm,
      borderRadius: RADIUS.xl,
      backgroundColor: colors.tabBar,
    },
    icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    item: { flex: 1, alignItems: 'center', gap: SPACE.xs, paddingHorizontal: 2 },
  });
