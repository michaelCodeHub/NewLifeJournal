import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { usePregnancy } from '../../../context/PregnancyContext';
import { Theme, useThemedStyles, useTheme, SPACE, GUTTER } from '../../../context/ThemeContext';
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
  ChipRow,
  StatTile,
  useTabBarClearance,
  Sheet,
  ListRow,
  Text,
  Tone,
  useToast,
} from '../../../components/ui';
import { SEVERITY, shortDate, symptomIcon, symptomTitle, visitIcon, visitTitle } from '../../../lib/journal';
import { AddSheet } from '../../../components/AddSheet';
import { MilestoneSheet } from '../../../components/MilestoneSheet';
import { trackEvent } from '../../../services/monitoring/analytics';
import { useLoadTrace } from '../../../services/monitoring/loadTrace';
import type { Milestone } from '../../../types';
import { ENTRY_TONE } from '../../../lib/homeFeed';
import { ProfileButton } from '../../../components/profile/ProfileButton';

type Filter = 'all' | 'visits' | 'symptoms' | 'milestones';

const FILTER_KIND: Record<Exclude<Filter, 'all'>, Kind> = { visits: 'visit', symptoms: 'symptom', milestones: 'milestone' };
type Kind = 'visit' | 'symptom' | 'milestone';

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
        accessibilityHint="Tap to edit, long press for options"
        style={styles.row}
      >
        <IconTile name={event.icon} tone={event.tone} />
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
  const { pregnancy, hospitalVisits, symptoms, milestones, loading, error, deleteHospitalVisit, deleteSymptom, deleteMilestone, getCurrentWeek } =
    usePregnancy();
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
  const bottomClearance = useTabBarClearance();
  const listRef = useRef<SectionList<TimelineEvent>>(null);

  // Build, sort and format once per data change — not on every render.
  const allEvents = useMemo<TimelineEvent[]>(() => {
    const out: TimelineEvent[] = [];
    for (const v of hospitalVisits) {
      const d = v.date.toDate();
      const extras = [v.weight ? `${v.weight} kg` : null, v.bloodPressure ? `BP ${v.bloodPressure}` : null].filter(Boolean);
      out.push({
        key: `v-${v.id}`,
        id: v.id,
        kind: 'visit',
        millis: d.getTime(),
        week: v.week,
        title: visitTitle(v),
        notes: v.notes,
        meta: [shortDate(d), timeFmt(d), ...extras].join(' · '),
        icon: visitIcon(v),
        tone: KIND_TONE.visit,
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
    return out.sort((a, b) => b.millis - a.millis);
  }, [hospitalVisits, symptoms, milestones]);

  const sections = useMemo(() => {
    const filtered = allEvents.filter((e) =>
      filter === 'all' ? true : e.kind === FILTER_KIND[filter]
    );
    const byWeek = new Map<number, TimelineEvent[]>();
    for (const e of filtered) {
      const list = byWeek.get(e.week);
      if (list) list.push(e);
      else byWeek.set(e.week, [e]);
    }
    return [...byWeek.entries()].sort((a, b) => b[0] - a[0]).map(([week, data]) => ({ week, data }));
  }, [allEvents, filter]);

  const onLongPress = useCallback((e: TimelineEvent) => {
    setSelected(e);
  }, []);

  // Visits and symptoms are edited on their own screens (same form as adding);
  // milestones in the milestone sheet.
  const editEvent = useCallback(
    (e: TimelineEvent) => {
      if (e.kind === 'visit') router.push({ pathname: '/(pregnancy)/visits', params: { edit: e.id } });
      else if (e.kind === 'symptom') router.push({ pathname: '/(pregnancy)/symptoms', params: { edit: e.id } });
      else {
        setEditingMilestone(milestones.find((m) => m.id === e.id) ?? null);
        setMilestoneOpen(true);
      }
    },
    [router, milestones]
  );

  const jumpToWeek = useCallback(
    (weekStr: string) => {
      trackEvent('week_selected', { source: 'timeline' });
      const idx = sections.findIndex((s) => String(s.week) === weekStr);
      if (idx >= 0) {
        listRef.current?.scrollToLocation({ sectionIndex: idx, itemIndex: 0, viewOffset: 48, animated: true });
      }
    },
    [sections]
  );

  if (loading) return <ScreenState loading />;
  if (!pregnancy) return <ScreenState icon="leaf-outline" title="No active pregnancy" />;

  const currentWeek = getCurrentWeek();

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.stats}>
        <StatTile value={String(hospitalVisits.length)} label={hospitalVisits.length === 1 ? 'visit' : 'visits'} tone={KIND_TONE.visit} />
        <StatTile value={String(symptoms.length)} label={symptoms.length === 1 ? 'symptom' : 'symptoms'} tone={KIND_TONE.symptom} />
        <StatTile value={String(milestones.length)} label={milestones.length === 1 ? 'milestone' : 'milestones'} tone={KIND_TONE.milestone} />
      </View>
      <ChipRow<Filter>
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
          { value: 'milestones', label: 'Milestones' },
        ]}
      />
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Header
        title="Journal"
        right={
          <>
            {sections.length > 1 ? (
              <HeaderAction name="calendar-number-outline" onPress={() => setWeekPickerOpen(true)} accessibilityLabel="Jump to week" />
            ) : null}
            <ProfileButton />
          </>
        }
      />
      <SectionList
        ref={listRef}
        sections={sections}
        keyExtractor={(e) => e.key}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={listHeader}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomClearance }]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        windowSize={11}
        onScrollToIndexFailed={() => {}}
        renderSectionHeader={({ section }) => (
          <View style={styles.weekHeader}>
            <Text variant="title2" accessibilityRole="header">
              Week {section.week}
              {section.week === currentWeek ? (
                <Text variant="body" color="textSecondary">
                  {'  '}This week
                </Text>
              ) : null}
            </Text>
            <Pill label={`${section.data.length} ${section.data.length === 1 ? 'entry' : 'entries'}`} />
          </View>
        )}
        renderItem={({ item }) => (
          <Card padded={false} style={styles.entry}>
            <EventRow event={item} onLongPress={onLongPress} onPress={editEvent} />
          </Card>
        )}
        ListEmptyComponent={
          <Card style={{ marginTop: SPACE.lg }}>
            <EmptyState
              icon="calendar-clear-outline"
              title={filter === 'all' ? 'Your story starts here' : `No ${filter} yet`}
              body="Log symptoms, visits and milestones and they'll appear here, grouped by week."
              action={<Button title="Add your first entry" icon="add" onPress={() => setAddOpen(true)} />}
            />
          </Card>
        }
      />

      <AddSheet mode="pregnancy" visible={addOpen} onClose={() => setAddOpen(false)} />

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
          value: String(s.week),
          label: `Week ${s.week}`,
          description: `${s.data.length} ${s.data.length === 1 ? 'entry' : 'entries'}`,
        }))}
        onSelect={jumpToWeek}
      />

      {/* Entry options */}
      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.title} subtitle={selected?.meta}>
        <Card padded={false}>
          <ListRow
            icon="create-outline"
            title="Edit entry"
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
        body={toDelete ? `"${toDelete.title}" will be removed from your journal.` : undefined}
        onConfirm={async () => {
          const e = toDelete;
          if (!e) return;
          try {
            if (e.kind === 'visit') await deleteHospitalVisit(e.id);
            else if (e.kind === 'symptom') await deleteSymptom(e.id);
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
    listContent: { paddingHorizontal: GUTTER },
    stats: { flexDirection: 'row', gap: SPACE.sm + 2 },
    listHeader: { gap: SPACE.lg, paddingTop: SPACE.sm, marginBottom: SPACE.sm },
    weekHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.md, paddingTop: SPACE.xl, paddingBottom: SPACE.md },
    entry: { marginBottom: SPACE.sm + 2 },
    rowWrap: { flexDirection: 'row', alignItems: 'flex-start' },
    row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACE.md + 1, padding: SPACE.md, paddingRight: 0 },
    more: { marginTop: SPACE.sm, marginRight: SPACE.sm },
    rowBody: { flex: 1, gap: 2, paddingTop: 1 },
    rowTitle: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  });

