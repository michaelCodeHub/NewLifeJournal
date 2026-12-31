import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SPACE } from '../../context/ThemeContext';
import { movementCount, shortDate } from '../../lib/journal';
import { kickPeriod, type KickPeriodMode } from '../../lib/kickPeriods';
import type { KickSession } from '../../types/pregnancy';
import { Card, IconButton, SegmentedControl, Text } from '../ui';
import { DayBars, DAY_BARS_MIN_HEIGHT } from './DayBars';

/**
 * Kicks per day for one week or month at a time, stepping back through the sessions already
 * loaded, as far as the start of the pregnancy (or the first session, if that's earlier).
 */
export const KicksPerDay = memo(function KicksPerDay({
  sessions,
  pregnancyStart,
}: {
  sessions: KickSession[];
  pregnancyStart?: Date | null;
}) {
  const [mode, setMode] = useState<KickPeriodMode>('week');
  /** 0 = the current week or month, -1 = the one before… */
  const [offset, setOffset] = useState(0);
  const period = useMemo(
    () => kickPeriod(sessions.map((s) => ({ date: s.date.toDate(), value: s.kickCount })), mode, offset),
    [sessions, mode, offset]
  );
  const isFirst = useMemo(() => {
    const starts = sessions.map((s) => s.date.toDate().getTime());
    if (pregnancyStart) starts.push(pregnancyStart.getTime());
    return starts.length > 0 && period.days[0].date.getTime() <= Math.min(...starts);
  }, [sessions, pregnancyStart, period]);
  const counted = period.days.filter((d) => d.value);
  const highest = counted.reduce((max, d) => Math.max(max, d.value ?? 0), 0);

  return (
    <Card style={styles.card}>
      <SegmentedControl<KickPeriodMode>
        accessibilityLabel="Show kicks by"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setOffset(0);
        }}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
      />
      <View style={styles.nav}>
        <IconButton
          name="chevron-back"
          variant="outline"
          onPress={() => setOffset((o) => o - 1)}
          disabled={isFirst}
          accessibilityLabel={`Previous ${mode}`}
        />
        <Text variant="headline" align="center" style={{ flex: 1 }} numberOfLines={1} accessibilityLiveRegion="polite">
          {period.title}
        </Text>
        <IconButton
          name="chevron-forward"
          variant="outline"
          onPress={() => setOffset((o) => Math.min(0, o + 1))}
          disabled={offset === 0}
          accessibilityLabel={`Next ${mode}`}
        />
      </View>
      {counted.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="callout" color="textMuted" align="center">
            No kick sessions this {mode}
          </Text>
        </View>
      ) : (
        <>
          <DayBars
            bars={period.days}
            dense={mode === 'month'}
            color="plum"
            accessibilityLabel={`Kicks per day, ${period.title}: ${counted
              .map((d) => `${shortDate(d.date)}, ${movementCount(d.value ?? 0)}`)
              .join('; ')}`}
          />
          {/* A month's bars are too thin for numbers, so give the scale in words. */}
          {mode === 'month' ? (
            <Text variant="footnote" color="textMuted" align="center">
              Most in one day: {movementCount(highest)}
            </Text>
          ) : null}
        </>
      )}
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: SPACE.md },
  nav: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  empty: { minHeight: DAY_BARS_MIN_HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
