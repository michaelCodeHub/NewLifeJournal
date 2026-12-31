/** Week sheet (spec R7, §6.2): same switch and pictures as Home, shared choice, facts caption, week 21 note. */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThemeProvider } from '../../context/ThemeContext';
import WeekDetailModal from '../../components/WeekDetailModal';
import { __resetWeekHeroViewForTests } from '../../hooks/useWeekHeroView';

/** The switch's container: role radiogroup on a non-accessible View (so its radios stay reachable), which getByRole can't see. */
const radioGroup = () => screen.queryByTestId('week-view-switch');

const mockArt: Record<number, number> = { 20: 1, 21: 1 };
jest.mock('../../constants/sizeComparisonImages', () => ({
  getSizeComparisonImage: (w: number) => mockArt[w],
}));

const info = (week: number) => ({
  week,
  babySize: week === 21 ? 'Carrot' : 'Banana',
  babyLength: week === 21 ? '10.5 inches' : '6.5 inches',
  babyWeight: week === 21 ? '12.7 ounces' : '10.6 ounces',
  babyDevelopment: [],
  motherChanges: [],
  tips: [],
});
jest.mock('../../services/firebase/weekInfoService', () => ({
  getWeekInfo: jest.fn(async (w: number) => info(w)),
  peekWeekInfo: jest.fn((w: number) => info(w)),
}));

const open = (isCompleted = false) =>
  render(
    <ThemeProvider>
      <WeekDetailModal visible initialWeek={20} isCompleted={isCompleted} onClose={() => undefined} />
    </ThemeProvider>
  );

beforeEach(async () => {
  __resetWeekHeroViewForTests();
  await AsyncStorage.clear();
});

it('starts from the saved view and shows length · weight under the line', async () => {
  await AsyncStorage.setItem('weekHero.view', 'baby');
  await open();
  await waitFor(() => expect(screen.getByRole('radio', { name: 'Baby view' })).toBeChecked());
  expect(screen.getByText('How your baby looks this week')).toBeOnTheScreen();
  // Shown, but hidden from screen readers: the Length / Weight card reads the same values.
  expect(screen.getByText('6.5 inches · 10.6 ounces', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.queryByText('6.5 inches · 10.6 ounces')).toBeNull();
  expect(screen.getByText('6.5 inches')).toBeOnTheScreen(); // the card's Length value is still read
});

it('has Baby, You and Tips tabs, and no Care tab', async () => {
  await open();
  for (const tab of ['Baby', 'You', 'Tips']) expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
  expect(screen.queryByText('Care')).toBeNull();
});

it('switches views, and the stepper keeps the view with the new week', async () => {
  await open();
  expect(screen.getByText(/About the size of a/)).toHaveTextContent('About the size of a banana');
  await fireEvent.press(screen.getByLabelText('Next week'));
  expect(screen.getByText(/About the size of a/)).toHaveTextContent('About the size of a carrot');
  expect(screen.getByText('From this week, length is measured head to heel.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('radio', { name: 'Baby view' }));
  expect(screen.getByText('How your baby looks this week')).toBeOnTheScreen();
  expect(await AsyncStorage.getItem('weekHero.view')).toBe('baby');
});

it('a week without a size picture has no switch', async () => {
  await open();
  await fireEvent.press(screen.getByLabelText('Previous week'));
  expect(radioGroup()).toBeNull();
  expect(screen.getByText(/About the size of a/)).toBeOnTheScreen();
});

it('after the birth: Baby view only, no switch, even with Size chosen (R13)', async () => {
  await AsyncStorage.setItem('weekHero.view', 'size');
  await open(true);
  expect(radioGroup()).toBeNull();
  expect(screen.queryByLabelText(/Show the (size|baby) picture/)).toBeNull();
  // Baby picture big; the line keeps the size since the switch isn't offered.
  expect(screen.getByText(/About the size of a/)).toHaveTextContent('About the size of a banana');
});

