import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { usePregnancy } from '../../../context/PregnancyContext';
import { useAuth } from '../../../context/AuthContext';
import { useBaby } from '../../../context/BabyContext';
import { babyDisplayName } from '../../../lib/arrival';
import { Theme, useThemedStyles, useTheme, SPACE, RADIUS, GUTTER, elevation, HERO_INK, HERO_GRADIENT } from '../../../context/ThemeContext';
import { getWeekInfo, peekWeekInfo, WeekInfo } from '../../../services/firebase/weekInfoService';
import WeekDetailModal from '../../../components/WeekDetailModal';
import { MilestoneSheet } from '../../../components/MilestoneSheet';
import { ComingUp, ForYouThisWeek, RecentlyLogged } from '../../../components/home/PregnancyHomeSections';
import { getPregnancyGrowthImage } from '../../../constants/pregnancyGrowthImages';
import { longDate, TOTAL_WEEKS, trimesterLabel } from '../../../lib/journal';
import {
  BrandGradient,
  Button,
  Card,
  Header,
  HeaderAction,
  IconTile,
  PressableScale,
  ScreenState,
  SectionHeader,
  Skeleton,
  Text,
} from '../../../components/ui';
import { Icon, IconName } from '../../../components/ui/Icon';
import { AskButton, AskCard } from '../../../components/chat/AskEntry';
import {
  resolveWeekView,
  WeekPictureLine,
  WeekPicture,
  WeekViewSwitch,
  weekHeroA11yLabel,
  useHeroLayout,
} from '../../../components/home/WeekPictures';
import { useIsNewWeek, useWeekHeroView } from '../../../hooks/useWeekHeroView';

/** Ink on the hero gradient: solid white text; size and weight carry the hierarchy (AA, 2026-12 contrast pass). */
const HERO = HERO_INK;

/**
 * Home: one calm column, read top to bottom.
 *   1. who/what week   2. the week card   3. log something   4. coming up
 *   5. this week, in plain words   6. for you this week   7. recently logged
 */
export default function PregnancyHomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { pregnancy, hospitalVisits, symptoms, milestones, kickSessions, loading, error, getCurrentWeek, getDaysUntilDue, isCompleted } =
    usePregnancy();
  // The linked baby's name is the fallback for the after-birth hero and journal card (no extra read).
  const { babies } = useBaby();
  const { user, setCurrentMode } = useAuth();

  const week = getCurrentWeek();
  const [weekInfo, setWeekInfo] = useState<WeekInfo | null>(() => (week ? peekWeekInfo(week) : null));
  const [weekInfoLoading, setWeekInfoLoading] = useState(!weekInfo);
  const [showWeekDetail, setShowWeekDetail] = useState(false);
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [chosenView, setChosenView] = useWeekHeroView();
  const isNewWeek = useIsNewWeek(week, !!pregnancy && !isCompleted);
  // Short screens tighten the gaps (twice with large text) so Length/Weight stay above the tab bar.
  const heroGap = useHeroLayout().gap;

  useEffect(() => {
    if (!week) return;
    let cancelled = false;
    setWeekInfoLoading(!peekWeekInfo(week));
    getWeekInfo(week).then((info) => {
      if (cancelled) return;
      setWeekInfo(info);
      setWeekInfoLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [week]);

  if (loading) return <ScreenState loading />;
  if (error) return <ScreenState title="Couldn't load your journal" body={error} icon="cloud-offline-outline" />;
  if (!pregnancy) {
    return (
      <ScreenState
        icon="leaf-outline"
        title="No active pregnancy"
        body="Set up your pregnancy to see your week-by-week journey."
        action={<Button title="Set up pregnancy" onPress={() => router.push('/(onboarding)/create-pregnancy')} />}
      />
    );
  }

  const daysUntilDue = getDaysUntilDue();
  const dueDate = pregnancy.dueDate.toDate();
  const progress = isCompleted ? 1 : Math.min(1, week / TOTAL_WEEKS);
  const babyName = babyDisplayName(pregnancy, babies);
  const birthDate = pregnancy.birthDate?.toDate() ?? pregnancy.completedAt?.toDate();
  const { canSwitch, view } = resolveWeekView(week, chosenView, isCompleted);
  const openWeek = () => setShowWeekDetail(true);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Header
        brand
        title="Zamevi"
        right={
          <>
            <AskButton />
            <HeaderAction
              name="notifications-outline"
              onPress={() => router.push('/(pregnancy)/notifications')}
              accessibilityLabel="Reminders"
            />
          </>
        }
      />

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Week card */}
        {isCompleted ? (
          <PressableScale
            scaleTo={0.985}
            onPress={openWeek}
            accessibilityLabel={`${babyName} is here. Opens the week details`}
            style={styles.heroShadow}
          >
            <BrandGradient style={styles.hero}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: SPACE.sm }}>
                  <View style={styles.heroChip}>
                    <Text variant="caption" style={{ color: HERO.ink }}>
                      Born
                    </Text>
                  </View>
                  <Text variant="title1" numberOfLines={2} style={{ color: HERO.ink }}>
                    {babyName} is here
                  </Text>
                  <Text variant="callout" style={{ color: HERO.ink }}>
                    {`${birthDate ? longDate(birthDate) : ''} · Week ${week}`}
                  </Text>
                </View>
                <View style={styles.babyFrame}>
                  <Image
                    source={getPregnancyGrowthImage(TOTAL_WEEKS)}
                    style={styles.babyImage}
                    contentFit="contain"
                    transition={200}
                    accessibilityIgnoresInvertColors
                  />
                </View>
              </View>
              <View style={styles.heroTrack}>
                <View style={[styles.heroFill, { width: '100%' }]} />
              </View>
            </BrandGradient>
          </PressableScale>
        ) : (
          // Three tap areas that all open the week, around the switch, which is its
          // own control (R6). Only the first is read out, with the whole hero's
          // label (R10); the picture is decorative.
          <View style={styles.heroShadow}>
            <BrandGradient style={[styles.hero, { gap: heroGap }]}>
              <PressableScale scaleTo={0.985} onPress={openWeek} accessibilityLabel={weekHeroA11yLabel(week, weekInfo)} style={{ gap: SPACE.sm }}>
                <View style={styles.heroChip}>
                  <Text variant="caption" style={{ color: HERO.ink }}>
                    {trimesterLabel(week)}
                  </Text>
                </View>
                <View style={styles.weekRow}>
                  <Text variant="display" tabular style={{ color: HERO.ink }}>
                    Week {week}
                  </Text>
                  <Text variant="callout" style={{ color: HERO.ink }}>
                    {' '}of {TOTAL_WEEKS}
                  </Text>
                </View>
                <Text variant="callout" style={{ color: HERO.ink }}>
                  {daysUntilDue > 0
                    ? `${daysUntilDue} ${daysUntilDue === 1 ? 'day' : 'days'} to go · Due ${dueDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                    : `Due date reached · ${longDate(dueDate)}`}
                </Text>
              </PressableScale>

              {canSwitch ? <WeekViewSwitch tone="hero" value={view} onChange={setChosenView} /> : null}

              {/* Tappable but hidden from screen readers (Android too): the main area's label covers it. */}
              <PressableScale
                scaleTo={1}
                haptic={false}
                onPress={openWeek}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
                testID="week-hero-pictures"
              >
                <WeekPicture week={week} view={view} tone="hero" entrance={isNewWeek} />
              </PressableScale>

              {/* Line, progress and stats: already in the main area's label, so hidden from screen readers entirely. */}
              <PressableScale
                scaleTo={1}
                haptic={false}
                onPress={openWeek}
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden
                testID="week-hero-details"
                style={{ gap: heroGap }}
              >
                <WeekPictureLine
                  week={week}
                  babySize={weekInfo?.babySize}
                  view={view}
                  canSwitch={canSwitch}
                  loading={weekInfoLoading}
                  tone="hero"
                />
                <View style={styles.heroTrack}>
                  <View style={[styles.heroFill, { width: `${progress * 100}%` }]} />
                </View>
                <View style={styles.heroStats}>
                  <HeroStat label="Length" value={weekInfo?.babyLength} loading={weekInfoLoading} />
                  <View style={styles.heroStatDivider} />
                  <HeroStat label="Weight" value={weekInfo?.babyWeight} loading={weekInfoLoading} />
                </View>
              </PressableScale>
            </BrandGradient>
          </View>
        )}

        {/* From week 37: one quiet prompt to record the birth and start baby mode (PRD F07). */}
        {!isCompleted && week >= 37 ? (
          <Card tone="tinted" tint="plumTint" style={styles.arrived}>
            <IconTile name="heart-outline" tone="plum" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">Has your baby arrived?</Text>
              <Text variant="footnote" color="textSecondary">
                Add the birth details and start your baby's journal.
              </Text>
            </View>
            <Button title="Yes" size="sm" variant="secondary" onPress={() => router.push('/(pregnancy)/arrived')} />
          </Card>
        ) : null}

        {/* After the birth: the way into baby mode. */}
        {isCompleted ? (
          <Card tone="tinted" tint="plumTint" style={styles.arrived}>
            <IconTile name="happy-outline" tone="plum" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="headline">{`${babyName}'s journal`}</Text>
              <Text variant="footnote" color="textSecondary">
                {pregnancy.transitionedToBabyId ? 'Feeds, diapers, sleep and growth.' : "Set up your baby's profile to start logging."}
              </Text>
            </View>
            <Button
              title={pregnancy.transitionedToBabyId ? 'Open' : 'Set up'}
              size="sm"
              variant="secondary"
              onPress={async () => {
                if (!pregnancy.transitionedToBabyId) return router.push('/(pregnancy)/arrived');
                await setCurrentMode('baby');
                router.replace('/baby/(tabs)/home');
              }}
            />
          </Card>
        ) : null}

        {/* The assistant (not in the bottom bar: five tabs). */}
        {!isCompleted ? <AskCard hint="Questions about this week, symptoms or what's normal." /> : null}

        {/* Log something. Pregnancy logging ends at the birth (Priya, v1): the baby's journal card above is the way in. */}
        {!isCompleted ? (
          <View>
            <SectionHeader title="Log today" />
            {/* Stage-aware: kicks from week 20 (PRD F13), contractions from week 28; milestones fill earlier slots. */}
            <View style={styles.shortcuts}>
              <Shortcut icon="thermometer-outline" label="Symptom" onPress={() => router.push({ pathname: '/(pregnancy)/symptoms', params: { add: '1' } })} />
              <Shortcut icon="medkit-outline" label="Visit" onPress={() => router.push({ pathname: '/(pregnancy)/visits', params: { add: '1' } })} />
              {week >= 20 ? (
                <Shortcut icon="footsteps-outline" label="Kicks" onPress={() => router.push('/(pregnancy)/kickcounter')} />
              ) : null}
              {week >= 28 ? (
                <Shortcut icon="timer-outline" label="Contractions" onPress={() => router.push('/(pregnancy)/contractiontimer')} />
              ) : (
                <Shortcut icon="star-outline" label="Milestone" onPress={() => setMilestoneOpen(true)} />
              )}
            </View>
          </View>
        ) : null}

        {/* Next appointment and what's usually scheduled around now */}
        {!isCompleted ? (
          <ComingUp
            visits={hospitalVisits}
            weekInfo={weekInfo}
            onOpenVisits={() => router.push('/(pregnancy)/visits')}
            onAddVisit={() => router.push({ pathname: '/(pregnancy)/visits', params: { add: '1' } })}
          />
        ) : null}

        {/* This week, in plain words */}
        <View>
          <SectionHeader title="Your baby this week" action="More" onAction={() => setShowWeekDetail(true)} />
          <Card onPress={() => setShowWeekDetail(true)} accessibilityLabel="Read more about this week">
            {weekInfoLoading ? (
              <View style={{ gap: SPACE.sm }}>
                <Skeleton width="85%" />
                <Skeleton width="70%" />
                <Skeleton width="78%" />
              </View>
            ) : weekInfo && weekInfo.babyDevelopment.length > 0 ? (
              <View style={{ gap: SPACE.sm + 2 }}>
                {weekInfo.babyDevelopment.slice(0, 3).map((item, i) => (
                  <View key={i} style={styles.bullet}>
                    <View style={styles.dot} />
                    <Text variant="body" color="textSecondary" style={{ flex: 1 }}>
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text variant="body" color="textMuted">
                Weekly notes will appear here.
              </Text>
            )}
          </Card>
        </View>

        {/* Your body this week + a daily tip */}
        {!isCompleted ? <ForYouThisWeek weekInfo={weekInfo} loading={weekInfoLoading} onMore={() => setShowWeekDetail(true)} /> : null}

        {/* The latest journal entries */}
        <RecentlyLogged
          visits={hospitalVisits}
          symptoms={symptoms}
          milestones={milestones}
          kickSessions={kickSessions}
          afterBirth={isCompleted}
          onSeeAll={() => router.push('/(pregnancy)/(tabs)/timeline')}
          onOpen={(e) =>
            router.push(
              e.kind === 'visit'
                ? '/(pregnancy)/visits'
                : e.kind === 'symptom'
                  ? '/(pregnancy)/symptoms'
                  : e.kind === 'kick'
                    ? '/(pregnancy)/kickcounter'
                    : '/(pregnancy)/(tabs)/timeline'
            )
          }
        />
      </ScrollView>

      <WeekDetailModal visible={showWeekDetail} initialWeek={week} isCompleted={isCompleted} onClose={() => setShowWeekDetail(false)} />
      <MilestoneSheet visible={milestoneOpen} onClose={() => setMilestoneOpen(false)} />
    </View>
  );
}

function HeroStat({ label, value, loading }: { label: string; value?: string; loading: boolean }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="caption" style={{ color: HERO.ink }}>
        {label}
      </Text>
      {loading ? (
        <View style={{ width: '70%', height: 16, borderRadius: 6, backgroundColor: HERO.line }} />
      ) : (
        <Text variant="calloutMedium" numberOfLines={1} style={{ color: HERO.ink }}>
          {value || '—'}
        </Text>
      )}
    </View>
  );
}

function Shortcut({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.94} accessibilityLabel={`Log ${label.toLowerCase()}`} style={shortcutStyles.item}>
      <View style={[shortcutStyles.circle, { backgroundColor: colors.primaryLight }]}>
        <Icon name={icon} size={22} color={colors.primaryDark} />
      </View>
      <Text variant="caption" color="textSecondary" numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

const shortcutStyles = StyleSheet.create({
  item: { flex: 1, alignItems: 'center', gap: SPACE.sm },
  circle: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});

const makeStyles = ({ colors, isDark }: Theme) =>
  StyleSheet.create({
    root: { flex: 1 },
    body: { paddingHorizontal: GUTTER, paddingTop: SPACE.md, paddingBottom: SPACE.huge, gap: SPACE.xxl },
    // A solid fill under the gradient lets iOS draw the shadow from the shape (no "cannot
    // calculate shadow efficiently" warning); the gradient covers it, same radius.
    heroShadow: { borderRadius: RADIUS.xl, backgroundColor: HERO_GRADIENT[1], ...elevation(isDark, 2) },
    hero: { gap: SPACE.lg, padding: SPACE.xl, borderRadius: RADIUS.xl, overflow: 'hidden' },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
    arrived: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
    heroChip: {
      alignSelf: 'flex-start',
      paddingHorizontal: SPACE.sm,
      paddingVertical: 3,
      borderRadius: RADIUS.pill,
      backgroundColor: HERO.pill,
    },
    weekRow: { flexDirection: 'row', alignItems: 'baseline' },
    babyFrame: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: 'rgba(255,255,255,0.94)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    babyImage: { width: 68, height: 68 },
    heroTrack: { height: 5, borderRadius: 3, backgroundColor: HERO.line, overflow: 'hidden' },
    heroFill: { height: '100%', borderRadius: 3, backgroundColor: HERO.ink },
    heroStats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.md,
      paddingTop: SPACE.lg,
      borderTopWidth: StyleSheet.hairlineWidth * 2,
      borderTopColor: HERO.line,
    },
    heroStatDivider: { width: StyleSheet.hairlineWidth * 2, alignSelf: 'stretch', backgroundColor: HERO.line },
    shortcuts: { flexDirection: 'row', justifyContent: 'space-between' },
    bullet: { flexDirection: 'row', gap: SPACE.md, alignItems: 'flex-start' },
    dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 8 },
  });
