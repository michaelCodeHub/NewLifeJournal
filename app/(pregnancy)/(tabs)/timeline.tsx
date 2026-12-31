import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { usePregnancy } from '../../../context/PregnancyContext';
import { Theme, useThemedStyles, useTheme, SPACE, GUTTER, RADIUS } from '../../../context/ThemeContext';
import {
  Button,
  Card,
  ConfirmSheet,
  SHEET_CLOSE_MS,
  EmptyState,
  Header,
  HeaderAction,
  IconButton,
  IconTile,
  OptionSheet,
  Pill,
  PressableScale,
  ScreenState,
  SegmentedControl,
  Sheet,
  ListRow,
  Text,
  Tone,
  useToast,
} from '../../../components/ui';
import { useToday } from '../../../hooks/useToday';
import { kickSessionTitle, longDate, SEVERITY, shortDate, symptomIcon, symptomTitle, visitIcon, visitStage, visitTitle } from '../../../lib/journal';
import { MilestoneSheet } from '../../../components/MilestoneSheet';
import { trackEvent } from '../../../services/monitoring/analytics';
import { useLoadTrace } from '../../../services/monitoring/loadTrace';
import type { Milestone } from '../../../types';
import { ENTRY_TONE } from '../../../lib/homeFeed';
import { AskButton } from '../../../components/chat/AskEntry';

type Filter = 'all' | 'visits' | 'symptoms' | 'kicks';
type Kind = 'visit' | 'symptom' | 'milestone' | 'kick';

const FILTER_KIND: Record<Exclude<Filter, 'all'>, Kind> = { visits: 'visit', symptoms: 'symptom', kicks: 'kick' };

interface TimelineEvent {
  key: string;
  id: string;
  kind: Kind;
  millis: number;
  week: number;
  title: string;
  notes?: string;
  meta: string;
  icon: React.ComponentProps<typeof IconTile>['name'];
  tone: Tone;
  severity?: 1 | 2 | 3 | 4 | 5;
  /** A visit still to come: listed under Upcoming, not in its week. */
  /** A visit that isn't in the past: listed above the weeks. */
  ahead?: 'today' | 'future';
}

interface TimelineSection {
  key: string;
  title: string;
  current: boolean;
  data: TimelineEvent[];
}

const KIND_TONE: Record<Kind, Tone> = ENTRY_TONE;

const timeFmt = (d: Date) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** One row. Memoized so filtering or deleting doesn't re-render every card. */
const EventRow = memo(function EventRow({
  event,
  onLongPress,
  onPress,
}: {
  event: TimelineEvent;
  onLongPress: (e: TimelineEvent) => void;
  onPress: (e: TimelineEvent) => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const sev = event.severity ? SEVERITY[event.severity] : null;
  // The options button sits beside (not inside) the pressable row, so the
  // web build doesn't nest one <button> in another.
  return (
    <View style={styles.rowWrap}>
      <PressableScale
        scaleTo={0.985}
        haptic={false}
        onPress={() => onPress(event)}
        onLongPress={() => onLongPress(event)}
        delayLongPress={350}
        accessibilityHint={event.kind === 'kick' ? 'Opens the kick counter, long press for options' : 'Tap to edit, long press for options'}
        style={styles.row}
      >
        <IconTile name={event.icon} tone={event.tone} size={36} />
        <View style={styles.rowBody}>
          <View style={styles.rowTitle}>
            <Text variant="bodyMedium" numberOfLines={1} style={{ flexShrink: 1 }}>
              {event.title}
            </Text>
            {sev ? <Pill label={sev.label} tone={sev.tone} /> : null}
          </View>
          <Text variant="footnote" color="textMuted">
            {event.meta}
          </Text>
          {event.notes ? (
            <Text variant="callout" color="textSecondary" numberOfLines={2} style={{ marginTop: 2 }}>
              {event.notes}
            </Text>
          ) : null}
        </View>
      </PressableScale>
      <View style={styles.more}>
        <IconButton
          name="ellipsis-horizontal"
          variant="plain"
          size={30}
          color="textMuted"
          onPress={() => onLongPress(event)}
          accessibilityLabel={`Options for ${event.title}`}
        />
      </View>
    </View>
  );
});

export default function TimelineScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {
    pregnancy,
    hospitalVisits,
    symptoms,
    milestones,
    kickSessions,
    loading,
    error,
    deleteHospitalVisit,
    deleteSymptom,
    deleteMilestone,
    deleteKickSession,
    getCurrentWeek,
  } = usePregnancy();
  useLoadTrace('timeline_load', { mode: 'pregnancy' }, loading ? 'loading' : error ? 'error' : 'success');

  const [filter, setFilter] = useState<Filter>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [weekPickerOpen, setWeekPickerOpen] = useState(false);
  const [selected, setSelected] = useState<TimelineEvent | null>(null);
  // The entry to delete stays set while the confirm sheet animates closed.
  const [toDelete, setToDelete] = useState<TimelineEvent | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<Milestone | null>(null);
  const listRef = useRef<SectionList<TimelineEvent, TimelineSection>>(null);

  const today = useToday();
  // Build, sort and format once per data change (or new day) — not on every render.
  const allEvents = useMemo<TimelineEvent[]>(() => {
    const out: TimelineEvent[] = [];
    for (const v of hospitalVisits) {
      const d = v.date.toDate();
      const stage = visitStage(v);
      const extras = [v.weight ? `${v.weight} kg` : null, v.bloodPressure ? `BP ${v.bloodPressure}` : null].filter(Boolean);
      out.push({
        key: `v-${v.id}`,
        id: v.id,
        kind: 'visit',
        millis: d.getTime(),
        week: v.week,
        title: visitTitle(v),
        notes: v.notes,
        // A picked date is stored at noon, so a visit today or later shows its day only: "12:00 PM" would read as the appointment time.
        meta: [...(stage !== 'past' ? [longDate(d), `Week ${v.week}`] : [shortDate(d), timeFmt(d)]), ...extras].join(' · '),
        icon: visitIcon(v),
        tone: KIND_TONE.visit,
        ahead: stage === 'past' ? undefined : stage,
      });
    }
    for (const s of symptoms) {
      const d = s.date.toDate();
      out.push({
        key: `s-${s.id}`,
        id: s.id,
        kind: 'symptom',
        millis: d.getTime(),
        week: s.week,
        title: symptomTitle(s),
        notes: s.notes,
        meta: `${shortDate(d)} · ${timeFmt(d)}`,
        icon: symptomIcon(s),
        tone: KIND_TONE.symptom,
        severity: s.severity,
      });
    }
    for (const m of milestones) {
      const d = m.date.toDate();
      out.push({
        key: `m-${m.id ?? d.getTime()}`,
        id: m.id,
        kind: 'milestone',
        millis: d.getTime(),
        week: m.week,
        title: m.title,
        notes: m.description,
        meta: shortDate(d),
        icon: 'star-outline',
        tone: KIND_TONE.milestone,
      });
    }
    for (const k of kickSessions) {
      const d = k.date.toDate();
      out.push({
        key: `k-${k.id}`,
        id: k.id,
        kind: 'kick',
        millis: d.getTime(),
        week: k.week,
        title: kickSessionTitle(k),
        notes: k.notes,
        meta: `${shortDate(d)} · ${timeFmt(d)}`,
        icon: 'footsteps-outline',
        tone: KIND_TONE.kick,
      });
    }
    return out.sort((a, b) => b.millis - a.millis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospitalVisits, symptoms, milestones, kickSessions, today]);

  const currentWeek = getCurrentWeek();

  // Today's and upcoming visits first (soonest at the top), then what was logged, week by week.
  const sections = useMemo<TimelineSection[]>(() => {
    const shown = allEvents.filter((e) => filter === 'all' || e.kind === FILTER_KIND[filter]);
    // Soonest first, as in Hospital visits (splitVisits): visits at the same time keep their saved order in both.
    const visitsAhead = (stage: 'today' | 'future') =>
      shown.filter((e) => e.ahead === stage).sort((a, b) => a.millis - b.millis);
    const ahead = [
      { key: 'today', title: 'Visits today', current: false, data: visitsAhead('today') },
      { key: 'upcoming', title: 'Upcoming', current: false, data: visitsAhead('future') },
    ].filter((s) => s.data.length > 0);
    const filtered = shown.filter((e) => !e.ahead);
    const byWeek = new Map<number, TimelineEvent[]>();
    for (const e of filtered) {
      const list = byWeek.get(e.week);
      if (list) list.push(e);
      else byWeek.set(e.week, [e]);
    }
    const weeks = [...byWeek.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([week, data]) => ({ key: String(week), title: `Week ${week}`, current: week === currentWeek, data }));
    return [...ahead, ...weeks];
  }, [allEvents, filter, currentWeek]);

  const onLongPress = useCallback((e: TimelineEvent) => {
    setSelected(e);
  }, []);

  // Visits and symptoms are edited on their own screens (same form as adding);
  // milestones in the milestone sheet. A kick session can't be edited: it opens the kick counter.
  const editEvent = useCallback(
    (e: TimelineEvent) => {
      if (e.kind === 'visit') router.push({ pathname: '/(pregnancy)/visits', params: { edit: e.id } });
      else if (e.kind === 'symptom') router.push({ pathname: '/(pregnancy)/symptoms', params: { edit: e.id } });
      else if (e.kind === 'kick') router.push('/(pregnancy)/kickcounter');
      else {
        setEditingMilestone(milestones.find((m) => m.id === e.id) ?? null);
        setMilestoneOpen(true);
      }
    },
    [router, milestones]
  );

  const jumpToSection = useCallback(
    (key: string) => {
      trackEvent('week_selected', { source: 'timeline' });
      const idx = sections.findIndex((s) => s.key === key);
      if (idx >= 0) {
        listRef.current?.scrollToLocation({ sectionIndex: idx, itemIndex: 0, viewOffset: 48, animated: true });
      }
    },
    [sections]
  );

  if (loading) return <ScreenState loading />;
  if (!pregnancy) return <ScreenState icon="leaf-outline" title="No active pregnancy" />;

  const listHeader = (
    <View style={styles.listHeader}>
      <SegmentedControl<Filter>
        accessibilityLabel="Show entries"
        value={filter}
        onChange={(f) => {
          setFilter(f);
          trackEvent('timeline_filtered', { action: f });
        }}
        options={[
          { value: 'all', label: 'All' },
          { value: 'visits', label: 'Visits' },
          { value: 'symptoms', label: 'Symptoms' },
          { value: 'kicks', label: 'Kicks' },
        ]}
      />
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Header
        title="Timeline"
        right={
          <>
            <AskButton />
            {sections.length > 1 ? (
              <HeaderAction name="calendar-number-outline" onPress={() => setWeekPickerOpen(true)} accessibilityLabel="Jump to week" />
            ) : null}
            <HeaderAction name="add" onPress={() => setAddOpen(true)} accessibilityLabel="Add entry" />
          </>
        }
      />
      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(e) => e.key}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={11}
        onScrollToIndexFailed={() => {}}
        renderSectionHeader={({ section }) => (
          <View style={styles.weekHeader}>
            <Text variant="overline" color={section.current ? 'primaryDark' : 'textMuted'}>
              {section.title}
              {section.current ? ' · This week' : ''}
            </Text>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.cardSlice,
              index === 0 && styles.cardTop,
              index === section.data.length - 1 && styles.cardBottom,
              index < section.data.length - 1 && styles.cardDivider,
            ]}
          >
            <EventRow event={item} onLongPress={onLongPress} onPress={editEvent} />
          </View>
        )}
        ListEmptyComponent={
          <Card style={{ marginTop: SPACE.lg }}>
            <EmptyState
              icon="calendar-clear-outline"
              title={filter === 'all' ? 'Your story starts here' : `No ${filter} yet`}
              body={
                filter === 'kicks'
                  ? "Sessions you save in the kick counter appear here, grouped by week."
                  : "Log symptoms and hospital visits and they'll appear here, grouped by week."
              }
              action={
                filter === 'kicks' ? (
                  <Button title="Open kick counter" icon="footsteps-outline" onPress={() => router.push('/(pregnancy)/kickcounter')} />
                ) : (
                  <Button title="Add your first entry" icon="add" onPress={() => setAddOpen(true)} />
                )
              }
            />
          </Card>
        }
      />

      {/* Add entry */}
      <Sheet visible={addOpen} onClose={() => setAddOpen(false)} title="Add to timeline">
        <Card padded={false}>
          <ListRow
            icon="thermometer-outline"
            tile
            tone={KIND_TONE.symptom}
            title="Log a symptom"
            subtitle="Nausea, fatigue, back pain…"
            onPress={() => {
              setAddOpen(false);
              // Navigate once this sheet has closed (its form opens as a new sheet there).
              setTimeout(() => router.push({ pathname: '/(pregnancy)/symptoms', params: { add: '1' } }), SHEET_CLOSE_MS);
            }}
          />
          <ListRow
            icon="medkit-outline"
            tile
            tone={KIND_TONE.visit}
            title="Add a hospital visit"
            subtitle="Checkups, scans and tests"
            onPress={() => {
              setAddOpen(false);
              setTimeout(() => router.push({ pathname: '/(pregnancy)/visits', params: { add: '1' } }), SHEET_CLOSE_MS);
            }}
          />
          <ListRow
            icon="star-outline"
            tile
            tone={KIND_TONE.milestone}
            title="Add a milestone"
            subtitle="First kick, baby shower, special moments"
            last
            onPress={() => {
              setAddOpen(false);
              // Let the first sheet finish closing before the next one opens.
              setTimeout(() => setMilestoneOpen(true), SHEET_CLOSE_MS);
            }}
          />
        </Card>
      </Sheet>

      <MilestoneSheet
        visible={milestoneOpen}
        milestone={editingMilestone}
        onClose={() => {
          setMilestoneOpen(false);
          setEditingMilestone(null);
        }}
      />

      {/* Jump to week */}
      <OptionSheet
        visible={weekPickerOpen}
        onClose={() => setWeekPickerOpen(false)}
        title="Jump to week"
        options={sections.map((s) => ({
          value: s.key,
          label: s.title,
          description: `${s.data.length} ${s.data.length === 1 ? 'entry' : 'entries'}`,
        }))}
        onSelect={jumpToSection}
      />

      {/* Entry options */}
      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.title} subtitle={selected?.meta}>
        <Card padded={false}>
          <ListRow
            icon={selected?.kind === 'kick' ? 'footsteps-outline' : 'create-outline'}
            title={selected?.kind === 'kick' ? 'Open kick counter' : 'Edit entry'}
            onPress={() => {
              const e = selected;
              setSelected(null);
              // Let this sheet close before the next screen or sheet opens.
              if (e) setTimeout(() => editEvent(e), e.kind === 'milestone' ? 300 : 0);
            }}
          />
          <ListRow
            icon="trash-outline"
            title="Delete entry"
            destructive
            last
            chevron={false}
            onPress={() => {
              const e = selected;
              setSelected(null);
              if (!e) return;
              // Open the confirm only once this sheet has fully closed.
              setToDelete(e);
              setTimeout(() => setConfirmDelete(true), SHEET_CLOSE_MS);
            }}
          />
        </Card>
      </Sheet>

      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this entry?"
        body={toDelete
            ? `"${toDelete.title}" will be removed from your timeline${toDelete.kind === 'kick' ? ' and the kick counter' : ''}.`
            : undefined}
        onConfirm={async () => {
          const e = toDelete;
          if (!e) return;
          try {
            if (e.kind === 'visit') await deleteHospitalVisit(e.id);
            else if (e.kind === 'symptom') await deleteSymptom(e.id);
            else if (e.kind === 'kick') await deleteKickSession(e.id);
            else await deleteMilestone(e.id);
            toast.show('Entry deleted');
          } catch (e: any) {
            toast.show(e?.message || 'Could not delete entry', 'error');
          }
        }}
      />
    </View>
  );
}

const makeStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    root: { flex: 1 },
    listContent: { paddingHorizontal: GUTTER, paddingBottom: SPACE.huge },
    listHeader: { gap: SPACE.lg, paddingTop: SPACE.sm, marginBottom: SPACE.sm },
    weekHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingTop: SPACE.xl, paddingBottom: SPACE.sm },
    // Each week is one soft-filled group (same as Card): no outline, hairline between rows.
    cardSlice: { backgroundColor: colors.card },
    cardTop: { borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg },
    cardBottom: { borderBottomLeftRadius: RADIUS.lg, borderBottomRightRadius: RADIUS.lg },
    cardDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowWrap: { flexDirection: 'row', alignItems: 'flex-start' },
    row: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md, padding: SPACE.md, paddingLeft: SPACE.lg },
    more: { marginTop: SPACE.sm, marginRight: SPACE.sm },
    rowBody: { flex: 1, gap: 2, paddingTop: 1 },
    rowTitle: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  });

