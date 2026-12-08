import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE, Theme, useTheme, useThemedStyles } from '../../context/ThemeContext';
import { Card, Text } from '../ui';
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
    { key: 'tools', label: 'Tools', icon: 'grid-outline' as const, chosen: false },
    { key: 'profile', label: 'Profile', icon: 'person-circle-outline' as const, chosen: false },
  ];
  return (
    <Card style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {items.map((i) => (
        <View key={i.key} style={styles.item} testID={`bar-preview-${i.key}`}>
          <Icon name={i.icon} size={22} color={i.chosen ? colors.primaryDark : colors.textMuted} />
          <Text variant="caption" color={i.chosen ? 'primaryDark' : 'textMuted'} numberOfLines={1} align="center">
            {i.label}
          </Text>
        </View>
      ))}
    </Card>
  );
}

const makeStyles = (_t: Theme) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', paddingVertical: SPACE.md, paddingHorizontal: SPACE.xs },
    item: { flex: 1, alignItems: 'center', gap: SPACE.xs, paddingHorizontal: 2 },
  });
