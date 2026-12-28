/**
 * Fruit/veg size-comparison pictures, one per week 3–40 (docs/specs/WEEK_HERO_BABY_AND_SIZE.md §6.5).
 * Same pattern as pregnancyGrowthImages.ts: 512² WebP, transparent, ≤25 KB each, in
 * /assets/size-comparison-weeks/week-NN.webp.
 *
 * Empty until the art is made. A week without a picture shows the Baby view and
 * no switch (R9), so this map can be filled in a week at a time.
 */
export const SIZE_COMPARISON_IMAGES: Partial<Record<number, number>> = {
  // 20: require('../assets/size-comparison-weeks/week-20.webp'),
};

/** First and last week that have a size comparison item (weeks 1–2: not yet conceived). */
export const SIZE_COMPARISON_FIRST_WEEK = 3;
export const SIZE_COMPARISON_LAST_WEEK = 40;

/** The week's size-comparison picture, or undefined when there is none yet. */
export const getSizeComparisonImage = (week: number): number | undefined => {
  const w = Math.round(week);
  if (w < SIZE_COMPARISON_FIRST_WEEK || w > SIZE_COMPARISON_LAST_WEEK) return undefined;
  return SIZE_COMPARISON_IMAGES[w];
};
