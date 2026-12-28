import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { usePregnancy } from '../../../context/PregnancyContext';
import { useAuth } from '../../../context/AuthContext';
import { useBaby } from '../../../context/BabyContext';
import { babyDisplayName } from '../../../lib/arrival';
import { Theme, useThemedStyles, useTheme, CONTROL, SPACE, RADIUS, elevation } from '../../../context/ThemeContext';
import { getWeekInfo, peekWeekInfo, WeekInfo } from '../../../services/firebase/weekInfoService';
import WeekDetailModal from '../../../components/WeekDetailModal';
import { DayStrip } from '../../../components/home/DayStrip';
import { ComingUp, ForYouThisWeek, RecentlyLogged } from '../../../components/home/PregnancyHomeSections';
import { ILLUSTRATIONS } from '../../../constants/illustrations';
import { tipOfTheDay } from '../../../lib/homeFeed';
import { longDate, sizeOfPhrase, TOTAL_WEEKS, trimesterLabel } from '../../../lib/journal';
import {
  Button,
  Card,
  HeaderAction,
  IconTile,
  PressableScale,
  Screen,
  ScreenState,
  SectionHeader,
  Skeleton,
  stageTone,
  Text,
  ValueRow,
  WeekRing,
} from '../../../components/ui';
import { Icon } from '../../../components/ui/Icon';
import { AskCard } from '../../../components/chat/AskEntry';
import { ProfileButton } from '../../../components/profile/ProfileButton';
import {
  resolveWeekView,
  isTinyWeek,
  TINY_CAPTION,
  WeekPicture,
  WeekViewSwitch,
  weekHeroA11yLabel,
  useHeroLayout,
} from '../../../components/home/WeekPictures';
import { useIsNewWeek, useWeekHeroView } from '../../../hooks/useWeekHeroView';
import { firstNameOf, personName } from '../../../lib/personName';

/**
 * Home: one calm column, read top to bottom.
 *   1. hello and this week's days   2. the week's ring   3. three facts   4. ask
 *   5. coming up   6. this week, in plain words   7. for you this week   8. recently logged
 * Logging lives on the plus in the bar (components/AddSheet.tsx).
 */
export default function PregnancyHomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { pregnancy, hospitalVisits, symptoms, milestones, loading, error, getCurrentWeek, getDaysUntilDue, isCompleted } =
    usePregnancy();
  // The linked baby's name is the fallback for the after-birth hero and journal card (no extra read).
  const { babies } = useBaby();
  const { user, userProfile, setCurrentMode } = useAuth();

  const week = getCurrentWeek();
  const [weekInfo, setWeekInfo] = useState<WeekInfo | null>(() => (week ? peekWeekInfo(week) : null));
  const [weekInfoLoading, setWeekInfoLoading] = useState(!weekInfo);
  const [showWeekDetail, setShowWeekDetail] = useState(false);
  const [chosenView, setChosenView] = useWeekHeroView();
  const isNewWeek = useIsNewWeek(week, !!pregnancy && !isCompleted);
  const heroLayout = useHeroLayout();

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
  const babyName = babyDisplayName(pregnancy, babies);
  const birthDate = pregnancy.birthDate?.toDate() ?? pregnancy.completedAt?.toDate();
  const { canSwitch, view } = resolveWeekView(week, chosenView, isCompleted);
  const openWeek = () => setShowWeekDetail(true);

  // Never the "User" placeholder: falls back to the name given in onboarding.
  const firstName = firstNameOf(
    personName({ profileName: userProfile?.name, motherName: pregnancy.motherName, displayName: user?.displayName })
  );
  const openJournal = () => router.push('/(pregnancy)/(tabs)/timeline');
  const size = weekInfo?.babySize && !/not yet/i.test(weekInfo.babySize) ? weekInfo.babySize : undefined;
  const facts = [weekInfo?.babyLength, weekInfo?.babyWeight].filter((v) => v && v !== 'N/A').join(', ');
  const tip = weekInfo ? tipOfTheDay(weekInfo.tips) : null;

  return (
    <>
      <Screen
        header={{
          lead: firstName ? 'Hello, ' : undefined,
          title: firstName || 'Hello',
          right: (
            <>
              <HeaderAction
                name="notifications-outline"
                onPress={() => router.push('/(pregnancy)/notifications')}
                accessibilityLabel="Reminders"
              />
              <ProfileButton />
            </>
          ),
        }}
        hills={{ tone: isCompleted ? 'rose' : stageTone(week), height: 440 }}
      >
        <DayStrip
          entries={[...hospitalVisits, ...symptoms, ...milestones].map((e) => e.date.toDate())}
          onPress={openJournal}
        />

        {/* The week: ring, picture, days to go */}
        {isCompleted ? (
          <PressableScale
            scaleTo={0.985}
            onPress={openWeek}
            accessibilityLabel={`${babyName} is here. Opens the week details`}
            style={[styles.hero, { gap: heroLayout.gap }]}
          >
            <WeekRing week={TOTAL_WEEKS} size={heroLayout.size.ring}>
              <Image
                source={ILLUSTRATIONS.newborn}
                style={{ width: heroLayout.size.ring * 0.62, height: heroLayout.size.ring * 0.76 }}
                contentFit="contain"
                transition={200}
                accessibilityIgnoresInvertColors
              />
            </WeekRing>
            <View style={styles.heroText}>
              <Text variant="display" align="center" numberOfLines={2}>
                {babyName} is here
              </Text>
              <Text variant="body" color="textSecondary" align="center">
                {`${birthDate ? longDate(birthDate) : ''} · Week ${week}`}
              </Text>
            </View>
          </PressableScale>
        ) : (
          // Two tap areas that both open the week, around the switch, which is its
          // own control (R6). Only the text is read out, with the whole hero's
          // label (R10); the picture is decorative.
          <View style={[styles.hero, { gap: heroLayout.gap }]}>
            <PressableScale
              scaleTo={1}
              haptic={false}
              onPress={openWeek}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
              testID="week-hero-pictures"
            >
              <WeekPicture week={week} view={view} entrance={isNewWeek} />
            </PressableScale>
            {canSwitch ? <WeekViewSwitch value={view} onChange={setChosenView} /> : null}
            <PressableScale scaleTo={0.985} onPress={openWeek} accessibilityLabel={weekHeroA11yLabel(week, weekInfo)} style={styles.heroText}>
              <Text variant="display" align="center" tabular>
                Week {week}
              </Text>
              <Text variant="body" color="textSecondary" align="center">
                {daysUntilDue > 0 ? `${daysUntilDue} days to go · ${trimesterLabel(week)}` : `Due date reached · ${longDate(dueDate)}`}
              </Text>
            </PressableScale>
            <PressableScale
              onPress={() => router.push({ pathname: '/(pregnancy)/symptoms', params: { add: '1' } })}
              scaleTo={0.96}
              accessibilityLabel="Log how you feel"
              style={styles.logPill}
            >
              <Text variant="bodyMedium">Log how you feel</Text>
              <Icon name="add" size={20} color={colors.textPrimary} />
            </PressableScale>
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
            <Button title="Yes" size="sm" onPress={() => router.push('/(pregnancy)/arrived')} />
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

        {/* The baby this week, in three facts. The hero's label already says them, so screen readers skip these. */}
        {!isCompleted ? (
          <PressableScale
            scaleTo={1}
            haptic={false}
            onPress={openWeek}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            testID="week-hero-details"
            style={{ gap: SPACE.sm + 2 }}
          >
            {week < 3 ? (
              <Card>
                <Text variant="headline" align="center">
                  Your journey is just beginning
                </Text>
              </Card>
            ) : weekInfoLoading ? (
              <Card style={{ gap: SPACE.md }}>
                <Skeleton width="70%" />
                <Skeleton width="50%" />
              </Card>
            ) : (
              <>
                {size ? (
                  <ValueRow
                    icon="fruit"
                    tone="gold"
                    label={isTinyWeek(week) ? `As big as. ${TINY_CAPTION}` : 'As big as'}
                    value={capitalize(sizeOfPhrase(size).text)}
                  />
                ) : null}
                {facts ? <ValueRow icon="ruler" tone="green" label="Size" value={facts} /> : null}
              </>
            )}
          </PressableScale>
        ) : null}

        {/* The assistant, with today's tip as the way in. */}
        {!isCompleted ? (
          <AskCard eyebrow={tip ? 'Good to know' : 'Ask anything'} hint={tip ?? "Questions about this week, symptoms or what's normal."} />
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
          afterBirth={isCompleted}
          onSeeAll={openJournal}
          onOpen={(e) =>
            router.push(
              e.kind === 'visit' ? '/(pregnancy)/visits' : e.kind === 'symptom' ? '/(pregnancy)/symptoms' : '/(pregnancy)/(tabs)/timeline'
            )
          }
        />
      </Screen>

      <WeekDetailModal visible={showWeekDetail} initialWeek={week} isCompleted={isCompleted} onClose={() => setShowWeekDetail(false)} />
    </>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const makeStyles = ({ colors, isDark }: Theme) =>
  StyleSheet.create({
    hero: { alignItems: 'center' },
    heroText: { alignItems: 'center', gap: SPACE.xs },
    logPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACE.sm,
      height: CONTROL.buttonMd,
      paddingHorizontal: SPACE.xl,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.surface,
      ...elevation(isDark, 1),
    },
    arrived: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
    bullet: { flexDirection: 'row', gap: SPACE.md, alignItems: 'flex-start' },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primaryMid, marginTop: 7 },
  });
