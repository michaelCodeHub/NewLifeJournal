import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useBaby } from '../../../context/BabyContext';
import { useAuth } from '../../../context/AuthContext';
import { elevation, useTheme, SPACE } from '../../../context/ThemeContext';
import {
  Button,
  Card,
  DashRing,
  DuoIcon,
  EmptyState,
  PastelTile,
  Screen,
  ScreenState,
  SectionHeader,
  StatTile,
  Text,
  TileGrid,
  TONES,
  type Tone,
} from '../../../components/ui';
import { DayStrip } from '../../../components/home/DayStrip';
import { RunningTimerCard } from '../../../components/baby/RunningTimerCard';
import { useLogSheets } from '../../../components/baby/useLogSheets';
import { useEntryOptions } from '../../../components/baby/useEntryOptions';
import { EntryRow, fromActivity } from '../../../components/baby/entries';
import { ageLabel, BABY_LOOK, dayOfLife, formatAgo, formatMinutes, hoursOfDay, lastOfType, minutesBetween, summarizeDay, timeOfDay } from '../../../lib/baby';
import { longDate } from '../../../lib/journal';
import { useNow } from '../../../hooks/useNow';
import { AskCard } from '../../../components/chat/AskEntry';
import { ProfileButton } from '../../../components/profile/ProfileButton';

/**
 * Baby home (F16): who and how old, today's 24 hours as a ring, anything running,
 * one-tap logging (Feed · Diaper · Sleep · Growth), today's totals and the latest entries.
 */
export default function BabyHomeScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { user, userProfile } = useAuth();
  const { baby, activities, loading, error, runningFeed, runningSleep } = useBaby();
  const now = useNow();
  const { open, sheets } = useLogSheets({ restoreDrafts: true });
  const options = useEntryOptions(open);

  const today = useMemo(() => summarizeDay(activities, now, now), [activities, now]);
  const recent = useMemo(() => activities.slice(0, 5).map((a) => fromActivity(a, now)), [activities, now]);
  const lastFeed = lastOfType(activities, 'feeding');
  const lastDiaper = lastOfType(activities, 'diaper');

  if (loading) return <ScreenState loading />;
  if (error && !baby) return <ScreenState title="Couldn't load your baby's journal" body={error} icon="cloud-offline-outline" />;
  if (!baby) {
    return (
      <ScreenState
        icon="happy-outline"
        title="Add your baby"
        body="Set up your baby's profile to start logging feeds, diapers and sleep."
        action={<Button title="Add baby" onPress={() => router.push('/(onboarding)/create-baby')} />}
      />
    );
  }

  const birth = baby.birthDate.toDate();
  const day = dayOfLife(birth, now);

  const age = ageLabel(birth, now);
  const hours = hoursOfDay(activities, now, now).map((k) => (k ? BABY_LOOK[k].tone : null));
  const openJournal = () => router.push('/baby/(tabs)/timeline');

  return (
    <>
      <Screen
        header={{
          lead: `${baby.name}, `,
          title: day === 1 ? 'born today' : age,
          right: <ProfileButton />,
        }}
        hills={{ tone: 'blue', height: 500 }}
      >
        <DayStrip entries={activities.map((a) => a.startedAt.toDate())} onPress={openJournal} now={now} />

        {/* Today as 24 hours, with the question every parent asks in the middle. */}
        <View style={styles.hero} testID="baby-hero">
          <DashRing tones={hours} size={260} width={15}>
            <View style={[styles.center, { backgroundColor: colors.surface }, elevation(isDark, 1)]}>
              <DuoIcon
                name={BABY_LOOK[runningSleep && !runningFeed ? 'sleep' : 'feeding'].icon}
                size={40}
                shape={TONES[BABY_LOOK[runningSleep && !runningFeed ? 'sleep' : 'feeding'].tone].mid}
              />
              <Text variant="callout" color="textSecondary">
                {runningFeed ? 'Feeding' : runningSleep ? 'Asleep' : 'Last feed'}
              </Text>
              <Text variant="title1" align="center" adjustsFontSizeToFit numberOfLines={1}>
                {runningFeed ? 'Now' : runningSleep ? formatMinutes(minutesBetween(runningSleep.startedAt.toDate(), now)) : lastFeed ? formatAgo(lastFeed.startedAt.toDate(), now).replace(' ago', '') : 'None yet'}
              </Text>
              {!runningFeed && !runningSleep && lastFeed ? (
                <Text variant="callout" color="textSecondary">
                  {timeOfDay(lastFeed.startedAt.toDate())}
                </Text>
              ) : null}
            </View>
          </DashRing>
          <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
            <LegendDot tone={BABY_LOOK.feeding.tone} label="Feed" />
            <LegendDot tone={BABY_LOOK.sleep.tone} label="Sleep" />
            <LegendDot tone={BABY_LOOK.diaper.tone} label="Diaper" />
          </View>
          <Text variant="callout" color="textSecondary" align="center">
            Day {day} · Born {longDate(birth)}
          </Text>
        </View>

        {runningFeed ? <RunningTimerCard activity={runningFeed} /> : null}
        {runningSleep ? <RunningTimerCard activity={runningSleep} /> : null}

        {/* Quick log */}
        <TileGrid columns={4}>
          <PastelTile {...BABY_LOOK.feeding} label="Feed" accessibilityLabel="Log feed" onPress={() => open({ kind: 'feeding' })} />
          <PastelTile {...BABY_LOOK.diaper} label="Diaper" accessibilityLabel="Log diaper" onPress={() => open({ kind: 'diaper' })} />
          <PastelTile {...BABY_LOOK.sleep} label="Sleep" accessibilityLabel="Log sleep" onPress={() => open({ kind: 'sleep' })} />
          <PastelTile {...BABY_LOOK.growth} label="Growth" accessibilityLabel="Log growth" onPress={() => open({ kind: 'growth' })} />
        </TileGrid>

        {/* Today's totals */}
        <View>
          <SectionHeader title="Today" />
          <View style={styles.stats}>
            <StatTile value={String(today.feeds)} label={today.feeds === 1 ? 'feed' : 'feeds'} tone={BABY_LOOK.feeding.tone} />
            <StatTile value={String(today.diapers)} label={today.diapers === 1 ? 'diaper' : 'diapers'} tone={BABY_LOOK.diaper.tone} />
            <StatTile value={today.sleepMinutes ? formatMinutes(today.sleepMinutes) : '0 min'} label="sleep" tone={BABY_LOOK.sleep.tone} />
          </View>
          {lastDiaper ? (
            <Text variant="callout" color="textSecondary" style={styles.lastDiaper}>
              Last diaper {formatAgo(lastDiaper.startedAt.toDate(), now)}
            </Text>
          ) : null}
        </View>

        {/* Recent */}
        <View>
          <SectionHeader title="Recent" action={recent.length ? 'See all' : undefined} onAction={openJournal} />
          {recent.length ? (
            <View style={styles.list}>
              {recent.map((e) => (
                <Card key={e.key} padded={false}>
                  <EntryRow entry={e} onPress={(x) => open(x.target)} onOptions={options.show} />
                </Card>
              ))}
            </View>
          ) : (
            <Card>
              <EmptyState icon="time-outline" title="Nothing logged yet" body="Tap Feed, Diaper or Sleep above — it takes a few seconds." />
            </Card>
          )}
        </View>

        <AskCard hint="Questions about feeds, sleep, diapers or your recovery." />
      </Screen>

      {sheets}
      {options.element}
    </>
  );
}

function LegendDot({ tone, label }: { tone: Tone; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: colors[TONES[tone].mid] }]} />
      <Text variant="footnote" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: SPACE.md },
  center: { width: 188, height: 188, borderRadius: 94, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.md },
  legend: { flexDirection: 'row', gap: SPACE.lg },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs + 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  stats: { flexDirection: 'row', gap: SPACE.sm + 2 },
  lastDiaper: { marginTop: SPACE.md },
  list: { gap: SPACE.sm + 2 },
});
