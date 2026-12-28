import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, IconName } from './Icon';
import { useTheme, GUTTER, RADIUS, SPACE, kit } from '../../context/ThemeContext';
import { PressableScale } from './PressableScale';
import { Text } from './Text';
import { Sheet } from './Sheet';

/* ------------------------------------------------------ SegmentedControl */

export { SegmentedControl } from './SegmentedControl';

/* ------------------------------------------------------------------ Chip */

export function Chip({
  label,
  selected,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  const { colors } = useTheme();
  const k = kit().chip;
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.95}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      style={[
        styles.chip,
        {
          height: k.height,
          borderRadius: k.radius,
          backgroundColor: selected ? colors.action : colors.surface,
          borderColor: selected ? colors.action : colors.border,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={selected ? colors.onAction : colors.textSecondary} /> : null}
      <Text variant="calloutMedium" color={selected ? 'onAction' : 'textPrimary'}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** One row of filter chips that slides under the screen edge. Tapping the selected one does nothing. */
export function ChipRow<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel?: string;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      style={styles.chipRow}
      contentContainerStyle={styles.chipRowContent}
    >
      {options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          icon={o.icon}
          selected={o.value === value}
          onPress={() => {
            if (o.value !== value) onChange(o.value);
          }}
        />
      ))}
    </ScrollView>
  );
}

/* ----------------------------------------------------------- OptionSheet */

export interface Option<T extends string> {
  value: T;
  label: string;
  description?: string;
  icon?: IconName;
}

/** A Sheet listing options with a checkmark on the selected one. Replaces the old hand-rolled pickers. */
export function OptionSheet<T extends string>({
  visible,
  onClose,
  title,
  options,
  value,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: Option<T>[];
  value?: T;
  onSelect: (v: T) => void;
}) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={[styles.optionList, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        {options.map((o, i) => {
          const active = o.value === value;
          return (
            <PressableScale
              key={o.value}
              haptic="selection"
              scaleTo={0.985}
              accessibilityState={{ selected: active }}
              onPress={() => {
                onSelect(o.value);
                onClose();
              }}
              style={[
                styles.option,
                i < options.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border },
                active && { backgroundColor: colors.primaryLight },
              ]}
            >
              {o.icon ? <Icon name={o.icon} size={20} color={active ? colors.primaryDark : colors.textSecondary} /> : null}
              <View style={{ flex: 1 }}>
                <Text variant="bodyMedium" color={active ? 'primaryDark' : 'textPrimary'}>
                  {o.label}
                </Text>
                {o.description ? (
                  <Text variant="footnote" color="textSecondary">
                    {o.description}
                  </Text>
                ) : null}
              </View>
              {active ? <Icon name="checkmark" size={20} color={colors.primaryDark} /> : null}
            </PressableScale>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chipRow: { marginHorizontal: -GUTTER, flexGrow: 0 },
  chipRowContent: { paddingHorizontal: GUTTER, gap: SPACE.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs + 2,
    paddingHorizontal: SPACE.lg - 1,
    borderWidth: 1.5,
  },
  optionList: { borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: RADIUS.lg, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingHorizontal: SPACE.lg, paddingVertical: 14 },
});
