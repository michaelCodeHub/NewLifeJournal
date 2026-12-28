import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { cornerCurveStyle, elevation, RADIUS, SPACE, Theme, useTheme, useThemedStyles } from '../../context/ThemeContext';
import { DuoIcon, Icon, IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { IconTile, TONES, type Tone } from './Surfaces';
import { Text } from './Text';

/** Lays tiles out in equal columns; a short last row keeps the column width. */
export function TileGrid({ columns = 3, children }: { columns?: number; children: React.ReactNode }) {
  const items = React.Children.toArray(children);
  const rows: React.ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap: GAP }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: GAP }}>
          {row.map((item, i) => (
            <View key={i} style={{ flex: 1 }}>
              {item}
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={`pad-${i}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** A white card with one icon and its name (Tools, quick log). `locked` shows the Plus padlock. */
export function ToolTile({
  icon,
  tone,
  label,
  onPress,
  locked,
  accessibilityLabel,
}: {
  icon: IconName;
  tone: Tone;
  label: string;
  onPress: () => void;
  locked?: boolean;
  accessibilityLabel?: string;
}) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} accessibilityLabel={accessibilityLabel ?? (locked ? `${label}, Plus` : label)} style={styles.tool}>
      <IconTile name={icon} tone={tone} size={50} />
      <Text variant="callout" align="center" numberOfLines={2} style={styles.toolLabel}>
        {label}
      </Text>
      {locked ? (
        <View style={[styles.lock, { backgroundColor: colors.goldTint }]}>
          <Icon name="lock-closed-outline" size={16} color={colors.gold} />
        </View>
      ) : null}
    </PressableScale>
  );
}

/** A pastel block with a big icon: the choices in the "Add to your journal" sheet. */
export function PastelTile({ icon, tone, label, onPress, accessibilityLabel }: { icon: IconName; tone: Tone; label: string; onPress: () => void; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      accessibilityLabel={accessibilityLabel ?? label}
      style={[base.pastel, cornerCurveStyle(), { backgroundColor: colors[t.bg] }]}
    >
      <DuoIcon name={icon} size={44} shape={t.mid} />
      <Text variant="callout" align="center" numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </PressableScale>
  );
}

/** The two large tools at the top of Tools: title, one line, and the icon in a rising circle. */
export function FeatureTile({ icon, tone, title, subtitle, onPress }: { icon: IconName; tone: Tone; title: string; subtitle: string; onPress: () => void }) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      accessibilityLabel={`${title}, ${subtitle}`}
      style={[base.feature, cornerCurveStyle(), { backgroundColor: colors[t.bg] }]}
    >
      <Text variant="title2" numberOfLines={2}>
        {title}
      </Text>
      <Text variant="callout" color={t.fg} numberOfLines={2}>
        {subtitle}
      </Text>
      <View style={[base.sun, { backgroundColor: colors.ringTrack }]}>
        <DuoIcon name={icon} size={52} shape={t.mid} />
      </View>
    </PressableScale>
  );
}

/** A count on a pastel: "3 visits". */
export function StatTile({ value, label, tone, style }: { value: string; label: string; tone: Tone; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={[base.stat, cornerCurveStyle(), { backgroundColor: colors[t.bg] }, style]}>
      <Text variant="number" numberOfLines={1} adjustsFontSizeToFit tabular>
        {value}
      </Text>
      <Text variant="callout" color={t.fg} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

/** A pastel card whose action sits in its bottom right corner. The whole card is the button. */
export function NotchCard({
  tone,
  eyebrow,
  title,
  icon,
  action,
  onPress,
  accessibilityLabel,
}: {
  tone: Tone;
  eyebrow: string;
  title: string;
  icon: IconName;
  action: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.985}
      accessibilityLabel={accessibilityLabel ?? `${eyebrow}. ${title}. ${action}`}
      style={[base.notch, cornerCurveStyle(), { backgroundColor: colors[t.bg] }]}
    >
      <View style={base.notchTop}>
        <View style={{ flex: 1, gap: SPACE.xs + 2 }}>
          <Text variant="callout" color={t.fg}>
            {eyebrow}
          </Text>
          <Text variant="title">{title}</Text>
        </View>
        <DuoIcon name={icon} size={60} shape={t.mid} />
      </View>
      <View style={[base.notchAction, { backgroundColor: colors.tabBar }]}>
        <Text variant="bodyMedium" style={{ color: colors.tabBarIcon }}>
          {action}
        </Text>
        <Icon name="chevron-forward" size={18} color={colors.tabBarIcon} />
      </View>
    </PressableScale>
  );
}

/** One fact on its own white card: icon, name, and the value in semibold. */
export function ValueRow({
  icon,
  tone,
  label,
  value,
  onPress,
  accessibilityLabel,
  left,
}: {
  icon: IconName;
  tone: Tone;
  label: string;
  value: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Drawn instead of the icon tile (a picture). */
  left?: React.ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  const content = (
    <>
      {left ?? <IconTile name={icon} tone={tone} />}
      <Text variant="body" numberOfLines={2} style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="bodyMedium" align="right" numberOfLines={2} style={{ maxWidth: '52%' }}>
        {value}
      </Text>
    </>
  );
  const label11y = accessibilityLabel ?? `${label}, ${value}`;
  return onPress ? (
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={label11y} style={styles.value}>
      {content}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={label11y} style={styles.value}>
      {content}
    </View>
  );
}

const GAP = 10;

const base = StyleSheet.create({
  pastel: { height: 112, borderRadius: RADIUS.xxl, alignItems: 'center', justifyContent: 'center', gap: SPACE.sm + 2, paddingHorizontal: SPACE.xs },
  feature: { minHeight: 196, borderRadius: RADIUS.xxl, padding: SPACE.lg + 2, gap: 2, overflow: 'hidden' },
  // A whole circle tucked into the bottom-right corner (not cut off by the card's edges).
  sun: { position: 'absolute', right: SPACE.md, bottom: SPACE.md, width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md + 2, paddingVertical: SPACE.md, gap: 1 },
  notch: { minHeight: 172, borderRadius: RADIUS.xxl, overflow: 'hidden', justifyContent: 'space-between' },
  notchTop: { flexDirection: 'row', gap: SPACE.md, padding: SPACE.xl, paddingBottom: SPACE.md },
  notchAction: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    height: 52,
    minWidth: 128,
    paddingHorizontal: SPACE.xl,
    borderTopLeftRadius: RADIUS.xxl,
  },
});

const makeStyles = ({ colors, isDark }: Theme) =>
  StyleSheet.create({
    tool: {
      minHeight: 116,
      borderRadius: RADIUS.xl,
      backgroundColor: colors.card,
      alignItems: 'center',
      paddingTop: SPACE.md + 2,
      paddingBottom: SPACE.md,
      paddingHorizontal: SPACE.xs + 2,
      gap: SPACE.sm + 2,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      ...elevation(isDark, 1),
    },
    toolLabel: { minHeight: 21 },
    lock: { position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    value: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.md + 1,
      minHeight: 68,
      paddingLeft: SPACE.md - 1,
      paddingRight: SPACE.md + 2,
      paddingVertical: SPACE.md - 1,
      borderRadius: RADIUS.xl,
      backgroundColor: colors.card,
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.border,
      ...elevation(isDark, 1),
    },
  });
