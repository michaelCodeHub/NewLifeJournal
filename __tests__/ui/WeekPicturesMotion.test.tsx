/**
 * The picture swap (R8, user's choice 2026-12-18): one disc, and a 200 ms crossfade
 * from the old picture to the new one when the view or week changes. Reduce Motion:
 * instant. No second picture (the chip was removed in rev 3).
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../context/ThemeContext';
import type { WeekHeroView } from '../../hooks/useWeekHeroView';

let mockReduce = false;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('../../__mocks__/reanimatedMock'),
  useReducedMotion: () => mockReduce,
}));
jest.mock('../../constants/sizeComparisonImages', () => ({ getSizeComparisonImage: () => 9001 }));

import { WeekPicture, CROSSFADE_MS } from '../../components/home/WeekPictures';

const ui = (view: WeekHeroView, week = 20) => (
  <ThemeProvider>
    <WeekPicture week={week} view={view} tone="hero" />
  </ThemeProvider>
);
const hidden = { includeHiddenElements: true };
const picture = () => {
  const all = screen.queryAllByTestId('week-picture', hidden);
  expect(all).toHaveLength(1); // one disc, one image
  return all[0];
};
// expo-image normalises `source`; the baby art points at week-NN.webp.
const shownFile = () => JSON.stringify(picture().props.source);
// expo-image normalises `transition={n}` to `{ duration: n }`.
const transition = () => {
  const t = picture().props.transition;
  return t && typeof t === 'object' ? t : { duration: t ?? 0 };
};

it('crossfades for 200 ms when switching Size|Baby, in the same image', async () => {
  mockReduce = false;
  const { rerender } = await render(ui('size'));
  expect(shownFile()).not.toContain('week-20.webp');
  expect(transition()).toMatchObject({ duration: 200, effect: 'cross-dissolve' });
  expect(CROSSFADE_MS).toBe(200);
  await rerender(ui('baby'));
  expect(shownFile()).toContain('week-20.webp');
  expect(transition()).toMatchObject({ duration: 200, effect: 'cross-dissolve' });
});

it('stepping weeks uses the same crossfade', async () => {
  mockReduce = false;
  const { rerender } = await render(ui('baby', 20));
  await rerender(ui('baby', 21));
  expect(shownFile()).toContain('week-21.webp');
  expect(transition()).toMatchObject({ duration: 200 });
});

it('with Reduce Motion the swap is instant', async () => {
  mockReduce = true;
  const { rerender } = await render(ui('size'));
  expect(transition().duration).toBe(0);
  await rerender(ui('baby'));
  expect(shownFile()).toContain('week-20.webp');
  expect(transition().duration).toBe(0);
});
