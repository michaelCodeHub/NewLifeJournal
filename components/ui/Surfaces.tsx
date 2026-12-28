import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import { haptics } from '../../lib/haptics';
import { DuoIcon, Icon, IconName } from './Icon';
import { useTheme, RADIUS, SPACE, elevation, ThemeColors, kit, cornerCurveStyle } from '../../context/ThemeContext';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/* ------------------------------------------------------------------ Card */

export interface CardProps extends ViewProps {
  onPress?: () => void;
  padded?: boolean;
  /** `plain` = white, softly lifted (default). `raised` = lifted further. `tinted` = a flat tint fill. */
  tone?: 'plain' | 'raised' | 'tinted';
  tint?: keyof ThemeColors;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Card({ onPress, padded = true, tone = 'plain', tint, style, children, accessibilityLabel, ...rest }: CardProps) {
  const { colors, isDark } = useTheme();
  const k = kit().card;
  const flat = tone === 'tinted';
  const base: ViewStyle = {
    backgroundColor: flat && tint ? colors[tint] : colors.card,
    borderRadius: k.radius,
    ...cornerCurveStyle(),
    // White on the warm canvas with a soft lift. Shadows don't read in dark: a hairline does.
    borderWidth: isDark && !flat ? 1 : 0,
    borderColor: colors.border,
    padding: padded ? SPACE.lg + 2 : 0,
    ...(flat ? null : elevation(isDark, tone === 'raised' ? 2 : 1)),
  };
  // Rows run to the edges of an unpadded card: clip them to its corners. On an inner view,
  // because clipping the card itself would cut off its shadow on iOS.
  const body = padded ? children : <View style={{ borderRadius: k.radius, overflow: 'hidden', ...cornerCurveStyle() }}>{children}</View>;
  if (onPress) {
    return (
      <PressableScale onPress={onPress} style={[base, style]} accessibilityLabel={accessibilityLabel} {...(rest as any)}>
        {body}
      </PressableScale>
    );
  }
  return (
    <View style={[base, style]} {...rest}>
      {body}
    </View>
  );
}

/* -------------------------------------------------------------- IconTile */

export type Tone = 'rose' | 'green' | 'orange' | 'red' | 'gold' | 'plum' | 'blue' | 'neutral';

export const TONES: Record<Tone, { fg: keyof ThemeColors; mid: keyof ThemeColors; bg: keyof ThemeColors }> = {
  rose: { fg: 'primaryDark', mid: 'primaryMid', bg: 'primaryLight' },
  green: { fg: 'green', mid: 'greenMid', bg: 'greenTint' },
  orange: { fg: 'orange', mid: 'orangeMid', bg: 'orangeTint' },
  red: { fg: 'red', mid: 'redMid', bg: 'redTint' },
  gold: { fg: 'gold', mid: 'goldMid', bg: 'goldTint' },
  plum: { fg: 'plum', mid: 'plumMid', bg: 'plumTint' },
  blue: { fg: 'blue', mid: 'blueMid', bg: 'blueTint' },
  neutral: { fg: 'textSecondary', mid: 'borderStrong', bg: 'surfaceSecondary' },
};

/** Pastel rounded square with an ink icon over a soft shape: the marker of one kind of entry. */
export function IconTile({
  name,
  tone = 'rose',
  size = 46,
  plain,
}: {
  name: IconName;
  tone?: Tone;
  size?: number;
  /** White, for a tile on a card of its own colour. */
  plain?: boolean;
}) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.36),
        ...cornerCurveStyle(),
        backgroundColor: plain ? colors.surface : colors[t.bg],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <DuoIcon name={name} size={Math.round(size * 0.58)} shape={t.mid} />
    </View>
  );
}

/* ------------------------------------------------------------------ Pill */

export function Pill({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <View style={[styles.pill, { backgroundColor: colors[t.bg], borderRadius: kit().pill.radius }]}>
      {icon ? <Icon name={icon} size={16} color={colors[t.fg]} /> : null}
      <Text variant="caption" color={t.fg}>
        {label}
      </Text>
    </View>
  );
}

/* --------------------------------------------------------------- ListRow */

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Tile colour; needs `tile` (a dev warning says so otherwise). */
  tone?: Tone;
  /** Text shown on the right (a value). */
  value?: string;
  /** Custom right element (switch, pill...). Not a button: on a pressable row it would nest one button in another. */
  right?: React.ReactNode;
  /**
   * A separate button at the end of the row (e.g. Delete). On a pressable row it
   * sits beside the row's button, never inside it (QA a11y: nested buttons are
   * invalid HTML on web and confuse screen readers).
   */
  action?: React.ReactNode;
  onPress?: () => void;
  /** Show the chevron. Defaults to true when `onPress` is set. */
  chevron?: boolean;
  destructive?: boolean;
  /** Hide the divider under this row (last row in a group). */
  last?: boolean;
  /**
   * Show the icon inside a tinted tile, coloured by `tone`. Only for rows that name a kind of
   * entry the user logs (Timeline add rows, Tools); that kind's colour everywhere. Other rows stay plain.
   */
  tile?: boolean;
  accessibilityLabel?: string;
}

/** A row's spoken label: title, then value, then subtitle (the parts that are set). */
export const rowA11yLabel = (title: string, value?: string, subtitle?: string) =>
  [title, value, subtitle].filter(Boolean).join(', ');

/** Settings-style row. Put several inside a <Card padded={false}> to make a grouped list. */
export function ListRow({
  title,
  subtitle,
  icon,
  tone,
  value,
  right,
  action,
  onPress,
  chevron,
  destructive,
  last,
  tile,
  accessibilityLabel,
}: ListRowProps) {
  const { colors } = useTheme();
  const k = kit().row;
  // `tone` only colours the tile; without `tile` the icon is plain and the tone is silently dropped.
  if (__DEV__ && tone && !tile) console.warn(`ListRow "${title}": tone="${tone}" has no effect without tile.`);
  const showChevron = chevron ?? !!onPress;
  const splitAction = !!action && !!onPress;
  const divider = { borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: colors.border };
  // VoiceOver/TalkBack read what's on the row, in order: "Charts, Plus",
  // "Bottom bar, Plus, Choose your second and third tabs" (QA F-20).
  const a11yLabel = accessibilityLabel ?? rowA11yLabel(title, value, subtitle);
  const content = (
    <View style={styles.row}>
      {icon ? (
        tile ? (
          <IconTile name={icon} tone={destructive ? 'red' : (tone ?? 'rose')} />
        ) : (
          // Settings-type rows: the same shape in a quiet fill, so colour keeps meaning "a kind of entry".
          <View style={[styles.quietTile, { backgroundColor: destructive ? colors.redTint : colors.surfaceSecondary }]}>
            <Icon name={icon} size={20} color={destructive ? colors.red : colors.textPrimary} />
          </View>
        )
      ) : null}
      <View
        style={[
          styles.rowBody,
          { minHeight: subtitle ? k.twoLineMinHeight : k.minHeight, paddingVertical: k.paddingVertical },
          !last && divider,
          splitAction && { paddingRight: SPACE.sm },
        ]}
      >
        <View style={styles.rowText}>
          <Text variant="bodyMedium" color={destructive ? 'red' : 'textPrimary'} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text variant="footnote" color="textMuted" numberOfLines={3}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {value ? (
          <Text variant="callout" color="textMuted" numberOfLines={2} align="right" style={styles.rowValue}>
            {value}
          </Text>
        ) : null}
        {right}
        {action && !splitAction ? action : null}
        {showChevron ? <Icon name="chevron-forward" size={20} color={colors.textMuted} /> : null}
      </View>
    </View>
  );
  if (!onPress) return content;
  // The action button goes beside the pressable row, with the divider carried under it.
  const withAction = (pressable: React.ReactElement) =>
    splitAction ? (
      <View style={styles.actionRow}>
        <View style={styles.actionMain}>{pressable}</View>
        <View style={[styles.actionSlot, !last && divider]}>{action}</View>
      </View>
    ) : (
      pressable
    );
  if (kit().touch === 'highlight') {
    // iOS table cells: the row greys out while pressed (no shrink, no dim).
    return withAction(
      <Pressable
        onPress={() => {
          haptics.light();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        style={({ pressed }) => (pressed ? { backgroundColor: colors.surfaceSecondary } : null)}
      >
        {content}
      </Pressable>
    );
  }
  return withAction(
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={a11yLabel}>
      {content}
    </PressableScale>
  );
}

/* -------------------------------------------------------- SectionHeader */

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Text variant="title2" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {title}
      </Text>
      {action && onAction ? (
        <PressableScale onPress={onAction} hitSlop={10} scaleTo={0.94}>
          <Text variant="calloutMedium" color="primaryDark">
            {action}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------ EmptyState */

export function EmptyState({
  icon,
  title,
  body,
  action,
  tone = 'rose',
}: {
  icon: IconName;
  title: string;
  body?: string;
  action?: React.ReactNode;
  tone?: Tone;
}) {
  const k = kit().empty;
  return (
    <View style={styles.empty}>
      <IconTile name={icon} tone={tone} size={k.iconSize} />
      <Text variant="headline" align="center">
        {title}
      </Text>
      {body ? (
        <Text variant="callout" color="textSecondary" align="center" style={{ maxWidth: 300 }}>
          {body}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: SPACE.sm }}>{action}</View> : null}
    </View>
  );
}

/* ----------------------------------------------------------- ProgressBar */

export function ProgressBar({ value, tone = 'rose', height = 8 }: { value: number; tone?: Tone; height?: number }) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  const fg = colors[TONES[tone].mid];
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors[TONES[tone].bg], overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: '100%', borderRadius: height, backgroundColor: fg }} />
    </View>
  );
}

/* ---------------------------------------------------------------- Avatar */

const AVATAR_TONES: Tone[] = ['green', 'orange', 'plum', 'blue', 'rose', 'gold'];
/** The same person always gets the same pastel. */
const toneForName = (name: string) => AVATAR_TONES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR_TONES.length];

/** Initials on a pastel (`plain` = white, for headers and coloured backdrops). */
export function Avatar({ name, size = 36, plain }: { name?: string | null; size?: number; plain?: boolean }) {
  const { colors } = useTheme();
  const tone = TONES[toneForName(name || '?')];
  const initials =
    (name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, size < 44 || plain ? 1 : 2)
      .map((s) => s[0]!.toUpperCase())
      .join('') || '?';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: plain ? colors.surface : colors[tone.bg],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant={size > 64 ? 'display' : size > 44 ? 'title2' : 'bodyMedium'} color={plain ? 'textPrimary' : tone.fg}>
        {initials}
      </Text>
    </View>
  );
}

/* --------------------------------------------------------------- Divider */

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border, marginLeft: inset }} />;
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: SPACE.lg, gap: SPACE.md },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingRight: SPACE.lg,
  },
  rowText: { flex: 1, gap: 1 },
  rowValue: { maxWidth: '55%', flexShrink: 1 },
  quietTile: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  actionRow: { flexDirection: 'row', alignItems: 'stretch' },
  actionMain: { flex: 1 },
  actionSlot: { justifyContent: 'center', paddingRight: SPACE.md },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACE.md,
    gap: SPACE.md,
  },
  empty: { alignItems: 'center', gap: SPACE.sm, paddingVertical: SPACE.xxxl, paddingHorizontal: SPACE.xxl },
});
