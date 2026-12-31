import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme, SPACE, RADIUS } from '../../context/ThemeContext';
import type { ThemeColors } from '../../context/ThemeContext';
import { Text } from '../ui';

export interface DayBar {
  label: string;
  /** null = a day that hasn't come yet: an empty bar with no number. */
  value: number | null;
}

const HEIGHT = 96;
const LABEL_WIDTH = 56;
/** Bars plus the numbers above and labels below, for a placeholder of the same height. */
export const DAY_BARS_MIN_HEIGHT = HEIGHT + 40;

/**
 * A small, themed bar chart for "per day" counts (e.g. kicks per day over a week).
 * `dense` is for a whole month: thin bars, no numbers above them, and labels that
 * may be wider than their bar (give only some of the bars one).
 * Plain views, so it looks the same on iOS, Android and web.
 */
export const DayBars = memo(function DayBars({
  bars,
  color = 'plum',
  dense = false,
  accessibilityLabel,
}: {
  bars: DayBar[];
  color?: keyof ThemeColors;
  dense?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const max = Math.max(1, ...bars.map((b) => b.value ?? 0));
  const chart = (
    <View style={[styles.row, dense && styles.rowDense]} accessible={!dense} accessibilityLabel={dense ? undefined : accessibilityLabel}>
      {bars.map((b, i) => (
        <View key={i} style={styles.col}>
          {dense ? null : (
            <Text variant="caption" color={b.value ? 'textSecondary' : 'textMuted'} tabular>
              {b.value ?? ' '}
            </Text>
          )}
          <View style={[styles.track, dense && styles.trackDense, { backgroundColor: colors.surfaceSecondary }]}>
            <View
              style={[
                styles.fill,
                dense && styles.fillDense,
                { height: `${((b.value ?? 0) / max) * 100}%`, backgroundColor: colors[color] as string },
              ]}
            />
          </View>
          {dense ? null : (
            <Text variant="caption" color="textMuted" align="center" numberOfLines={1}>
              {b.label || ' '}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
  if (!dense) return chart;
  // A month's bars are narrower than their labels, so the labels get a row of their
  // own, each centred under its bar instead of squeezed into the bar's column.
  return (
    <View style={styles.dense} accessible accessibilityLabel={accessibilityLabel}>
      {chart}
      <View>
        {/* Gives the row its height, at any text size. */}
        <Text variant="caption"> </Text>
        {bars.map((b, i) =>
          b.label ? (
            <Text
              key={i}
              variant="caption"
              color="textMuted"
              align="center"
              numberOfLines={1}
              style={[styles.labelDense, { left: `${((i + 0.5) / bars.length) * 100}%` }]}
            >
              {b.label}
            </Text>
          ) : null
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE.sm, alignItems: 'flex-end' },
  rowDense: { gap: 2 },
  col: { flex: 1, alignItems: 'center', gap: SPACE.xs },
  track: { width: '70%', maxWidth: 28, height: HEIGHT, borderRadius: RADIUS.sm, justifyContent: 'flex-end', overflow: 'hidden' },
  trackDense: { width: '100%', borderRadius: 2 },
  fill: { width: '100%', borderRadius: RADIUS.sm },
  fillDense: { borderRadius: 2 },
  dense: { gap: SPACE.xs },
  // Room for two digits at the largest text size; labelled bars are seven apart, so labels never meet.
  labelDense: { position: 'absolute', top: 0, width: LABEL_WIDTH, marginLeft: -LABEL_WIDTH / 2 },
});
