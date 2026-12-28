import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react-native';
import PregnancyHomeScreen from '../../app/(pregnancy)/(tabs)/home';
import { ThemeProvider } from '../../context/ThemeContext';

const mockGetCurrentWeek = jest.fn(() => 20);
const mockGetDaysUntilDue = jest.fn(() => 140);

jest.mock('../../context/PregnancyContext', () => ({
  usePregnancy: jest.fn(),
}));

const mockBabies: { id: string; name: string }[] = [];
jest.mock('../../context/BabyContext', () => ({ useBaby: () => ({ babies: mockBabies }) }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: jest.fn(),
  useOptionalAuth: () => null, // the Ask button / card
}));

jest.mock('../../services/firebase/weekInfoService', () => ({
  getWeekInfo: jest.fn(),
  peekWeekInfo: jest.fn(() => null),
}));

// Size pictures per week; empty like the shipped map unless a test adds some.
const mockArt: Record<number, number> = {};
jest.mock('../../constants/sizeComparisonImages', () => ({
  getSizeComparisonImage: (w: number) => mockArt[w],
}));

// The modals are covered separately; keep the home render light.
let mockLastSheetProps: Record<string, unknown> = {};
jest.mock('../../components/WeekDetailModal', () => {
  const { View } = require('react-native');
  return (props: { visible: boolean }) => {
    mockLastSheetProps = props;
    return props.visible ? <View testID="week-detail-open" /> : null;
  };
});

import { usePregnancy } from '../../context/PregnancyContext';
import { useAuth } from '../../context/AuthContext';
import { getWeekInfo } from '../../services/firebase/weekInfoService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { __resetWeekHeroViewForTests } from '../../hooks/useWeekHeroView';

/** The switch's container: role radiogroup on a non-accessible View (so its radios stay reachable), which getByRole can't see. */
const radioGroup = () => screen.queryByTestId('week-view-switch');

const mockUsePregnancy = usePregnancy as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;
const mockGetWeekInfo = getWeekInfo as jest.Mock;

const mockPregnancy = {
  id: 'preg-123',
  motherName: 'Alice Smith',
  dueDate: { toDate: () => new Date(Date.now() + 140 * 24 * 60 * 60 * 1000) },
  currentWeek: 20,
  status: 'active',
};

const mockWeekInfo = {
  week: 20,
  babySize: 'banana',
  babyLength: '25.6 cm',
  babyWeight: '300 g',
  babyDevelopment: ['Baby can hear sounds', 'Movements are stronger'],
  motherChanges: ['Baby bump is more visible'],
  tips: ['Stay hydrated'],
  dailyTips: [
    { title: 'Stay Hydrated', subtitle: 'Drink 8 glasses of water', icon: '💧', color: '#4A90D9' },
    { title: 'Rest Well', subtitle: 'Get 8 hours of sleep', icon: '😴', color: '#9B59B6' },
  ],
};

const renderHome = async () =>
  await render(
    <ThemeProvider>
      <PregnancyHomeScreen />
    </ThemeProvider>
  );

const withPregnancy = (week = 20, days = 140) =>
  mockUsePregnancy.mockReturnValue({
    hospitalVisits: [],
    symptoms: [],
    milestones: [],
    pregnancy: mockPregnancy,
    loading: false,
    error: null,
    getCurrentWeek: jest.fn(() => week),
    getDaysUntilDue: jest.fn(() => days),
  });

beforeEach(async () => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockArt)) delete mockArt[Number(k)];
  __resetWeekHeroViewForTests();
  await AsyncStorage.clear();
  mockUseAuth.mockReturnValue({ user: { uid: 'user-123', displayName: 'Alice', photoURL: null }, loading: false });
  mockGetWeekInfo.mockResolvedValue(mockWeekInfo);
});

describe('PregnancyHomeScreen', () => {
  it('opens the same week page from the top card and from "Your baby this week" → More', async () => {
    withPregnancy(20, 140);
    await renderHome();
    expect(screen.queryByTestId('week-detail-open')).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Week 20 of 40\..*Opens this week's details\.$/));
    expect(screen.getByTestId('week-detail-open')).toBeOnTheScreen();
  });

  it('opens the week page from every More link on Home', async () => {
    withPregnancy(20, 140);
    const mores = (await renderHome(), screen.getAllByText('More'));
    expect(mores.length).toBeGreaterThan(0);
    for (const more of mores) {
      await fireEvent.press(more);
      expect(screen.getByTestId('week-detail-open')).toBeOnTheScreen();
    }
  });

  it('shows a loading indicator while data is being fetched', async () => {
    mockUsePregnancy.mockReturnValue({
    hospitalVisits: [],
    symptoms: [],
    milestones: [],
      pregnancy: null,
      loading: true,
      error: null,
      getCurrentWeek: mockGetCurrentWeek,
      getDaysUntilDue: mockGetDaysUntilDue,
    });
    await renderHome();
    expect(screen.getByTestId('screen-loading')).toBeTruthy();
  });

  it('offers setup when there is no active pregnancy', async () => {
    mockUsePregnancy.mockReturnValue({
    hospitalVisits: [],
    symptoms: [],
    milestones: [],
      pregnancy: null,
      loading: false,
      error: null,
      getCurrentWeek: jest.fn(() => 0),
      getDaysUntilDue: jest.fn(() => 0),
    });
    await renderHome();
    expect(screen.getByText('No active pregnancy')).toBeTruthy();
    expect(screen.getByText('Set up pregnancy')).toBeTruthy();
  });

  it('has no greeting line at the top, and shows the current week', async () => {
    withPregnancy();
    await renderHome();
    expect(screen.queryByText(/Good (morning|afternoon|evening)/)).toBeNull();
    await waitFor(() => expect(screen.getByText(/Week 20/)).toBeTruthy());
  });

  it('shows days to go and the current week', async () => {
    withPregnancy();
    await renderHome();
    expect(screen.getByText(/140 days to go/)).toBeTruthy();
    expect(screen.getByText(/Week 20/)).toBeTruthy();
  });

  it('loads week info for the derived week and shows baby size', async () => {
    withPregnancy();
    await renderHome();
    await waitFor(() => expect(mockGetWeekInfo).toHaveBeenCalledWith(20));
    await waitFor(() => expect(screen.getByText(/banana/i, { includeHiddenElements: true })).toBeTruthy());
    expect(screen.getByText('Baby can hear sounds')).toBeTruthy();
  });

  it.each([
    [8, 224, '1st trimester'],
    [20, 140, '2nd trimester'],
    [32, 56, '3rd trimester'],
  ])('week %i shows %s', async (week, days, label) => {
    withPregnancy(week, days);
    await renderHome();
    await waitFor(() => expect(screen.getAllByText(new RegExp(label as string, 'i')).length).toBeGreaterThan(0));
  });

  it('shows quick-log actions for symptoms and visits', async () => {
    withPregnancy();
    await renderHome();
    expect(screen.getByLabelText('Log symptom')).toBeTruthy();
    expect(screen.getByLabelText('Log visit')).toBeTruthy();
  });
});

describe('week hero: Size and Baby views', () => {
  // The line and stats are hidden from screen readers (the main area's label has them), so look past that.
  const line = () => screen.getByText(/About the size of|How your baby looks this week/, { includeHiddenElements: true });

  it('reads the whole hero as one label once the week info is in', async () => {
    withPregnancy(20, 140);
    await renderHome();
    await waitFor(() =>
      expect(
        screen.getByLabelText("Week 20 of 40. Your baby is about the size of a banana, 25.6 cm, 300 g. Opens this week's details.")
      ).toBeOnTheScreen()
    );
  });

  it('without a size picture: Baby view, no switch, and the size sentence stays (R9)', async () => {
    withPregnancy(20, 140);
    await renderHome();
    await waitFor(() => expect(line()).toHaveTextContent('About the size of a banana'));
    expect(radioGroup()).toBeNull();
    expect(screen.queryByLabelText(/Show the (size|baby) picture/)).toBeNull();
    expect(screen.queryByText('Size', { includeHiddenElements: true })).toBeNull(); // the old Size stat is gone (R5)
    expect(screen.getByText('Length', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('with a size picture: Size by default; the switch swaps the one picture without opening the week', async () => {
    mockArt[20] = 1;
    withPregnancy(20, 140);
    await renderHome();
    await waitFor(() => expect(line()).toHaveTextContent('About the size of a banana'));
    expect(screen.getByRole('radio', { name: 'Size view' })).toBeChecked();

    await fireEvent.press(screen.getByRole('radio', { name: 'Baby view' }));
    expect(line()).toHaveTextContent('How your baby looks this week');
    expect(screen.getByRole('radio', { name: 'Baby view' })).toBeChecked();
    expect(await AsyncStorage.getItem('weekHero.view')).toBe('baby');

    await fireEvent.press(screen.getByRole('radio', { name: 'Size view' }));
    expect(line()).toHaveTextContent('About the size of a banana');
    expect(screen.queryByTestId('week-detail-open')).toBeNull();
    // One picture only, no second "other view" chip (user feedback 2026-12-18).
    expect(screen.getAllByTestId('week-picture', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByLabelText(/Show the (size|baby) picture/)).toBeNull();

    await fireEvent.press(screen.getByTestId('week-hero-pictures', { includeHiddenElements: true }));
    expect(screen.getByTestId('week-detail-open')).toBeOnTheScreen();
  });

  it('weeks 1–2: no switch, "just beginning" (R13)', async () => {
    mockArt[2] = 1;
    withPregnancy(2, 266);
    await renderHome();
    expect(screen.getByText('Your journey is just beginning', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(radioGroup()).toBeNull();
  });

  it('weeks 3–6 add the "Tiny! About 1 mm" caption under the size', async () => {
    mockGetWeekInfo.mockResolvedValue({ ...mockWeekInfo, week: 4, babySize: 'Poppy seed' });
    withPregnancy(4, 252);
    await renderHome();
    await waitFor(() => expect(line()).toHaveTextContent('About the size of a poppy seed'));
    expect(screen.getByText('Tiny! About 1 mm', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('no tiny caption from week 7', async () => {
    withPregnancy(20, 140);
    await renderHome();
    await waitFor(() => expect(line()).toBeOnTheScreen());
    expect(screen.queryByText('Tiny! About 1 mm', { includeHiddenElements: true })).toBeNull();
  });
});

describe('week hero: three tap areas (R6, R10)', () => {
  const flat = (style: unknown) => Object.assign({}, ...([] as unknown[]).concat(style as never).flat(Infinity).filter(Boolean));

  it('only the main area is read out, with the full label; the switch is a radio group', async () => {
    mockArt[20] = 1;
    withPregnancy(20, 140);
    await renderHome();
    const label = "Week 20 of 40. Your baby is about the size of a banana, 25.6 cm, 300 g. Opens this week's details.";
    await waitFor(() => expect(screen.getByLabelText(label)).toBeOnTheScreen());
    expect(screen.getByLabelText(label).props.accessibilityRole ?? 'button').toBe('button');
    // The other two areas open the week too but aren't separate stops for a screen reader.
    expect(screen.getByTestId('week-hero-pictures', { includeHiddenElements: true }).props.accessible).toBe(false);

    // A plain container (accessible would hide the radios from VoiceOver), so match it by props.
    expect(radioGroup()).not.toBeNull();
    expect(radioGroup()!.props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'Picture' });
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('the switch options are at least 44 pt to touch', async () => {
    mockArt[20] = 1;
    withPregnancy(20, 140);
    await renderHome();
    for (const radio of screen.getAllByRole('radio')) {
      const { minHeight } = flat(radio.props.style);
      const slop = radio.props.hitSlop ?? {};
      expect(minHeight + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });

  it('screen readers hear the stats once: the picture and details areas are hidden, the switch stays reachable', async () => {
    mockArt[20] = 1;
    withPregnancy(20, 140);
    await renderHome();
    await waitFor(() => expect(screen.getByText('Length', { includeHiddenElements: true })).toBeOnTheScreen());
    // Not exposed to accessibility at all (Android would otherwise read "How your baby looks…, Length…" again).
    expect(screen.queryByText('Length')).toBeNull();
    expect(screen.queryByText(/About the size of/)).toBeNull();
    expect(screen.getByTestId('week-hero-details', { includeHiddenElements: true }).props).toMatchObject({
      importantForAccessibility: 'no-hide-descendants',
      accessibilityElementsHidden: true,
    });
    // The picture is decorative: hidden, like the details. The switch is the way to change it.
    expect(screen.getByTestId('week-hero-pictures', { includeHiddenElements: true }).props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no-hide-descendants',
      accessibilityElementsHidden: true,
    });
    expect(screen.getByRole('radio', { name: 'Size view' })).toBeOnTheScreen();
    // Still tappable.
    await fireEvent.press(screen.getByTestId('week-hero-details', { includeHiddenElements: true }));
    expect(screen.getByTestId('week-detail-open')).toBeOnTheScreen();
  });

  it('passes "after the birth" to the week sheet', async () => {
    mockUsePregnancy.mockReturnValue({
      hospitalVisits: [],
      symptoms: [],
      milestones: [],
      pregnancy: { ...mockPregnancy, status: 'completed' },
      loading: false,
      error: null,
      isCompleted: true,
      getCurrentWeek: jest.fn(() => 40),
      getDaysUntilDue: jest.fn(() => 0),
    });
    await renderHome();
    expect(screen.getByLabelText(/Your baby is here/)).toBeOnTheScreen();
    expect(mockLastSheetProps).toMatchObject({ isCompleted: true });
  });
});

describe('Log today', () => {
  const completed = (pregnancy: Record<string, unknown> = {}) =>
    mockUsePregnancy.mockReturnValue({
      hospitalVisits: [],
      symptoms: [],
      milestones: [],
      pregnancy: { ...mockPregnancy, status: 'completed', ...pregnancy },
      loading: false,
      error: null,
      isCompleted: true,
      getCurrentWeek: jest.fn(() => 40),
      getDaysUntilDue: jest.fn(() => 0),
    });

  it('shows the pregnancy shortcuts during the pregnancy', async () => {
    withPregnancy(30, 70);
    await renderHome();
    expect(screen.getByText('Log today')).toBeOnTheScreen();
    for (const label of ['Symptom', 'Visit', 'Kicks', 'Contractions']) expect(screen.getByText(label)).toBeOnTheScreen();
  });

  it("after the birth, falls back to the linked baby's name", async () => {
    completed({ babyName: undefined, transitionedToBabyId: 'b1' });
    mockBabies.splice(0, mockBabies.length, { id: 'b1', name: 'Mia' });
    await renderHome();
    expect(screen.getByText("Mia's journal")).toBeOnTheScreen();
    expect(screen.getByText('Mia is here', { includeHiddenElements: true })).toBeOnTheScreen();
    mockBabies.splice(0);
  });

  it('is hidden after the birth; the baby journal card stays (Priya, v1)', async () => {
    completed();
    await renderHome();
    expect(screen.getByText("Your baby's journal")).toBeOnTheScreen();
    expect(screen.queryByText('Log today')).toBeNull();
    for (const label of ['Symptom', 'Visit', 'Kicks', 'Contractions', 'Milestone']) expect(screen.queryByText(label)).toBeNull();
  });

  it("the empty Recently logged card doesn't point at the hidden shortcuts", async () => {
    withPregnancy(20, 140);
    const { unmount } = await renderHome();
    expect(screen.getByText(/Start with a shortcut above/)).toBeOnTheScreen();
    await unmount();

    completed();
    await renderHome();
    expect(screen.queryByText(/Start with a shortcut above/)).toBeNull();
    expect(screen.getByText(/Your baby's journal above is where new entries go/)).toBeOnTheScreen();
  });
});

