import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon, IconName } from '../../components/ui/Icon';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../../context/AuthContext';
import { usePregnancy } from '../../context/PregnancyContext';
import { SPACE, Theme, useTheme, useThemedStyles } from '../../context/ThemeContext';
import { addKickSession } from '../../services/firebase/kickCounterService';
import type { KickSession } from '../../types/pregnancy';
import {
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  IconButton,
  IconTile,
  ListRow,
  Pill,
  ProgressBar,
  Screen,
  ScreenState,
  SectionHeader,
  Text,
  useToast,
} from '../../components/ui';
import {
  ElapsedText,
  KicksPerDay,
  HistorySkeleton,
  PulseButton,
  StatsCard,
  formatAgo,
  formatSessionDate,
  formatShort,
  formatTimeOfDay,
} from '../../components/timers';
import { SHORT_SCREEN_HEIGHT } from '../../components/home/WeekPictures';
import { haptics } from '../../lib/haptics';
import { pregnancyStart } from '../../lib/pregnancyDates';
import { kickSessionTitle, movementCount } from '../../lib/journal';
import { useStoredSession } from '../../hooks/useStoredSession';

interface LiveKicks {
  startedAt: number;
  kicks: number[];
}

/**
 * How many movements a session times, a common way to count. Not a pass mark: a count never
 * says whether a baby is well, so nothing on screen may praise reaching it or warn below it.
 */
const COUNT_TO = 10;

/** Approved medical wording: always on screen, whatever the count. Don't reword it or tie it to a number. */
const MOVEMENT_ADVICE =
  "Every baby has their own pattern. If your baby is moving less than usual, or their movements change, call your doctor, midwife or labor ward now. Don't wait until tomorrow, whatever your count is.";

export default function KickCounterScreen() {
  const toast = useToast();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  // A smaller button on short phones (iPhone SE) keeps the advice in view without scrolling.
  const shortScreen = useWindowDimensions().height <= SHORT_SCREEN_HEIGHT;
  const { user } = useAuth();
  // The history comes from the context's listener, shared with the timeline and Home.
  const { pregnancy, loading, getCurrentWeek, kickSessions: sessions, kickSessionsLoading: loadingSessions, deleteKickSession } =
    usePregnancy();

  // Live session. Times are epoch millis; the UI derives elapsed time from them.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [kicks, setKicks] = useState<number[]>([]);
  const startedAtRef = useRef<number | null>(null);
  const kicksRef = useRef<number[]>([]);
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState<KickSession | null>(null);

  const uid = user?.uid;
  const pregnancyId = pregnancy?.id;

  // The live session is mirrored to the device, so leaving the screen or
  // restarting the app picks it up where it was (PRD F13).
  const [stored, saveLive, clearLive, restored] = useStoredSession<LiveKicks>(
    uid && pregnancyId ? `kicks:live:${uid}:${pregnancyId}` : null
  );
  useEffect(() => {
    if (!restored || !stored || startedAtRef.current !== null) return;
    startedAtRef.current = stored.startedAt;
    kicksRef.current = stored.kicks;
    setStartedAt(stored.startedAt);
    setKicks(stored.kicks);
  }, [restored, stored]);

  const active = startedAt !== null;
  const count = kicks.length;
  const lastKickAt = count > 0 ? kicks[count - 1] : null;
  const countedInSec = startedAt !== null && count >= COUNT_TO ? (kicks[COUNT_TO - 1] - startedAt) / 1000 : null;

  const resetSession = useCallback(() => {
    startedAtRef.current = null;
    kicksRef.current = [];
    setStartedAt(null);
    setKicks([]);
    clearLive();
  }, [clearLive]);

  const handleTap = useCallback(() => {
    haptics.medium();
    const now = Date.now();
    if (startedAtRef.current === null) {
      startedAtRef.current = now;
      kicksRef.current = [];
      setStartedAt(now);
      setKicks([]);
      saveLive({ startedAt: now, kicks: [] });
      return;
    }
    const next = [...kicksRef.current, now];
    kicksRef.current = next;
    setKicks(next);
    saveLive({ startedAt: startedAtRef.current, kicks: next });
    // 'info': the default toast is a green tick with a success buzz.
    if (next.length === COUNT_TO) toast.show(`${COUNT_TO} movements counted`, 'info');
  }, [toast, saveLive]);

  const handleUndo = useCallback(() => {
    if (kicksRef.current.length === 0) return;
    const next = kicksRef.current.slice(0, -1);
    kicksRef.current = next;
    setKicks(next);
    if (startedAtRef.current !== null) saveLive({ startedAt: startedAtRef.current, kicks: next });
  }, [saveLive]);

  const handleFinish = useCallback(async () => {
    const start = startedAtRef.current;
    if (!uid || !pregnancyId || start === null) return;
    const kickCount = kicksRef.current.length;

    if (kickCount === 0) {
      resetSession();
      toast.show('No movements recorded, so nothing was saved', 'info');
      return;
    }

    const durationMinutes = Math.max(1, Math.round((Date.now() - start) / 60000));
    setSaving(true);
    try {
      await addKickSession(uid, pregnancyId, {
        pregnancyId,
        date: Timestamp.fromMillis(start),
        week: getCurrentWeek(),
        kickCount,
        durationMinutes,
        targetReached: kickCount >= COUNT_TO, // stored with older sessions too; never shown
      });
      resetSession();
      toast.show(`Saved ${movementCount(kickCount)} in ${durationMinutes} min`);
    } catch (e: any) {
      console.error('Error saving kick session:', e);
      // Keep the session on screen so it can be retried.
      toast.show('Could not save session. Try again.', 'error');
    } finally {
      setSaving(false);
    }
  }, [uid, pregnancyId, getCurrentWeek, resetSession, toast]);

  const handleDelete = useCallback(async () => {
    if (!toDelete) return;
    try {
      await deleteKickSession(toDelete.id);
      toast.show('Session deleted');
    } catch (e: any) {
      console.error('Error deleting kick session:', e);
      toast.show('Could not delete session', 'error');
    }
  }, [deleteKickSession, toDelete, toast]);

  const requestDelete = useCallback((s: KickSession) => setToDelete(s), []);

  const startDay = useMemo(() => {
    const due = pregnancy?.dueDate?.toDate();
    return due ? pregnancyStart(due) : null;
  }, [pregnancy?.dueDate]);

  const summary = useMemo(() => {
    if (sessions.length === 0) return null;
    const n = sessions.length;
    const avgKicks = Math.round(sessions.reduce((sum, s) => sum + s.kickCount, 0) / n);
    const avgMinutes = Math.round(sessions.reduce((sum, s) => sum + s.durationMinutes, 0) / n);
    return { n, avgKicks, avgMinutes };
  }, [sessions]);

  if (loading || !restored) return <ScreenState loading />;
  if (!pregnancy) return <ScreenState icon="leaf-outline" title="No active pregnancy" />;

  return (
    <Screen
      header={{ variant: 'bar', title: 'Kick counter' }}
      contentStyle={{ paddingTop: SPACE.xl }}
    >
      <View style={styles.hero}>
        <PulseButton
          color="plum"
          active={active}
          size={shortScreen ? 140 : undefined}
          onPress={handleTap}
          accessibilityLabel={active ? `Count a movement. ${count} counted so far` : 'Start counting movements'}
        >
          {active ? (
            <>
              <Text variant="display" color="onPrimary" tabular>
                {count}
              </Text>
              <Text variant="caption" color="onPrimary" align="center">
                Tap for each movement
              </Text>
            </>
          ) : (
            <>
              <Icon name="footsteps-outline" size={32} color={colors.onPrimary} />
              <Text variant="headline" color="onPrimary">
                Start
              </Text>
              <Text variant="caption" color="onPrimary" align="center">
                Tap to begin counting
              </Text>
            </>
          )}
        </PulseButton>
      </View>

      <Card style={styles.guide}>
        <View style={styles.guideTop}>
          <IconTile name="footsteps-outline" tone="plum" size={36} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="headline">{active ? `${Math.min(count, COUNT_TO)} of ${COUNT_TO} movements` : 'How it works'}</Text>
            <Text variant="footnote" color="textSecondary">
              A common way to count is to time 10 movements. Your doctor or midwife may suggest a different way.
            </Text>
          </View>
        </View>
        {active ? (
          <View style={{ gap: SPACE.sm }}>
            <ProgressBar value={count / COUNT_TO} tone="plum" />
            {countedInSec !== null ? (
              <Pill label={`${COUNT_TO} movements in ${formatShort(countedInSec)}`} />
            ) : null}
          </View>
        ) : (
          <Text variant="callout" color="textSecondary">
            Pick a time your baby is usually active, lie on your side, and tap for every kick, flutter, swish or roll.
          </Text>
        )}
      </Card>

      <Text>{MOVEMENT_ADVICE}</Text>

      {active && startedAt !== null ? (
        <>
          <StatsCard
            items={[
              { label: 'Movements', value: String(count) },
              { label: 'Elapsed', value: <ElapsedText startedAt={startedAt} variant="headline" /> },
              {
                label: 'Last movement',
                value:
                  lastKickAt !== null ? <ElapsedText startedAt={lastKickAt} variant="headline" format={formatAgo} /> : '—',
              },
            ]}
          />
          <Text variant="footnote" color="textMuted" align="center">
            Started {formatTimeOfDay(new Date(startedAt))}
            {count > 0 ? ` · first movement ${formatTimeOfDay(new Date(kicks[0]))}` : ''}
          </Text>
          <View style={styles.actions}>
            <Button title="Finish session" size="lg" fullWidth loading={saving} onPress={handleFinish} />
            {count > 0 ? (
              <Button title="Undo last movement" icon="arrow-undo-outline" variant="ghost" size="sm" onPress={handleUndo} />
            ) : null}
          </View>
        </>
      ) : (
        <>
          {sessions.length ? (
            <View>
              <SectionHeader title="Kicks per day" />
              <KicksPerDay sessions={sessions} pregnancyStart={startDay} />
            </View>
          ) : null}

          {summary ? (
            <StatsCard
              items={[
                { label: 'Sessions', value: String(summary.n) },
                { label: 'Avg movements', value: String(summary.avgKicks) },
                { label: 'Avg time', value: `${summary.avgMinutes} min` },
              ]}
            />
          ) : null}

          <View>
            <SectionHeader title="History" />
            {loadingSessions ? (
              <HistorySkeleton />
            ) : sessions.length === 0 ? (
              <Card>
                <EmptyState
                  icon="footsteps-outline"
                  tone="plum"
                  title="No sessions yet"
                  body="Your saved kick counts will appear here, so you can spot changes in your baby's pattern."
                />
              </Card>
            ) : (
              <Card padded={false}>
                {sessions.map((s, i) => (
                  <HistoryRow key={s.id} session={s} last={i === sessions.length - 1} onDelete={requestDelete} />
                ))}
              </Card>
            )}
          </View>
        </>
      )}

      <ConfirmSheet
        visible={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete this session?"
        body={
          toDelete
            ? `${movementCount(toDelete.kickCount)} on ${formatSessionDate(toDelete.date.toDate())} will be removed.`
            : undefined
        }
        onConfirm={handleDelete}
      />
    </Screen>
  );
}

const HistoryRow = memo(function HistoryRow({
  session,
  last,
  onDelete,
}: {
  session: KickSession;
  last: boolean;
  onDelete: (s: KickSession) => void;
}) {
  return (
    <ListRow
      icon="footsteps-outline"
      title={kickSessionTitle(session)}
      subtitle={`${formatSessionDate(session.date.toDate())} · Week ${session.week}`}
      last={last}
      right={
        <IconButton
          name="trash-outline"
          variant="plain"
          size={30}
          color="textMuted"
          onPress={() => onDelete(session)}
          accessibilityLabel={`Delete session from ${formatSessionDate(session.date.toDate())}`}
        />
      }
    />
  );
});

const makeStyles = (_: Theme) =>
  StyleSheet.create({
    hero: { alignItems: 'center' },
    guide: { gap: SPACE.md },
    guideTop: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
    actions: { gap: SPACE.sm, alignItems: 'center' },
  });
