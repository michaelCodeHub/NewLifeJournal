import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TONES, type Tone } from '../ui';
import { cornerCurveStyle, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';

export interface StatItem {
  label: string;
  /** A string, or a node such as <ElapsedText /> for live values. */
  value: React.ReactNode;
}

/** A row of (usually three) pastel tiles in the tool's colour, each a value over its label. */
export function StatsCard({ items, tone = 'plum' }: { items: StatItem[]; tone?: Tone }) {
  const { colors } = useTheme();
  const t = TONES[tone];
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View key={item.label} style={[styles.tile, cornerCurveStyle(), { backgroundColor: colors[t.bg] }]}>
          {typeof item.value === 'string' || typeof item.value === 'number' ? (
            <Text variant="title2" tabular numberOfLines={1} adjustsFontSizeToFit>
              {item.value}
            </Text>
          ) : (
            item.value
          )}
          <Text variant="footnote" color={t.fg} numberOfLines={1} adjustsFontSizeToFit>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: SPACE.sm + 2 },
  tile: { flex: 1, gap: 2, borderRadius: RADIUS.lg, paddingHorizontal: SPACE.md + 2, paddingVertical: SPACE.md },
});
