import { StyleSheet, View } from 'react-native';
import { cornerCurveStyle, elevation, RADIUS, SPACE, useTheme } from '../../context/ThemeContext';
import { PressableScale, Text } from '../ui';

const DAY = 864e5;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Monday to Sunday of the week `now` is in. */
export function weekDays(now = new Date()): Date[] {
  const today = startOfDay(now);
  const back = (today.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - back + i));
}

/** This week at a glance: today on white, a rose dot on every day that has an entry. Opens the journal. */
export function DayStrip({ entries, onPress, now = new Date() }: { entries: Date[]; onPress: () => void; now?: Date }) {
  const { colors, isDark } = useTheme();
  const today = startOfDay(now).getTime();
  const logged = new Set(entries.map((d) => startOfDay(d).getTime()));
  const days = weekDays(now);
  const named = days.filter((d) => logged.has(d.getTime())).map((d) => d.toLocaleDateString(undefined, { weekday: 'long' }));
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.985}
      accessibilityLabel={`This week. ${named.length ? `Entries on ${named.join(', ')}` : 'No entries yet'}. Opens your journal`}
      style={styles.row}
    >
      {days.map((d) => {
        const t = d.getTime();
        const isToday = t === today;
        const future = t - today > DAY / 2;
        return (
          <View
            key={t}
            style={[
              styles.day,
              cornerCurveStyle(),
              isToday ? { backgroundColor: colors.surface, ...elevation(isDark, 1) } : null,
              future ? styles.future : null,
            ]}
          >
            <Text variant="caption" color={isToday ? 'textPrimary' : 'textSecondary'}>
              {d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}
            </Text>
            <Text variant={isToday ? 'headline' : 'callout'} tabular>
              {d.getDate()}
            </Text>
            <View style={[styles.dot, { backgroundColor: logged.has(t) ? colors.primary : 'transparent' }]} />
          </View>
        );
      })}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, maxWidth: 48, alignItems: 'center', gap: 3, paddingTop: SPACE.sm + 1, paddingBottom: SPACE.sm, borderRadius: RADIUS.md },
  future: { opacity: 0.62 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
