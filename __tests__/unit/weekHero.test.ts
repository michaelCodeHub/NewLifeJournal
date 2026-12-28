/**
 * Week hero (docs/specs/WEEK_HERO_BABY_AND_SIZE.md §8): the a/an helper, the size
 * list and asset map for weeks 3–40, which view shows, and the remembered choice.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import { __resetWeekHeroViewForTests, useWeekHeroView } from '../../hooks/useWeekHeroView';
import { indefiniteArticle, sizeOfPhrase } from '../../lib/journal';
import { buildAllWeekDocs } from '../../constants/pregnancyWeeks';
import {
  getSizeComparisonImage,
  SIZE_COMPARISON_IMAGES,
  SIZE_COMPARISON_FIRST_WEEK,
  SIZE_COMPARISON_LAST_WEEK,
} from '../../constants/sizeComparisonImages';
import { cleanParams } from '../../services/monitoring/analytics';

const mockTrack = jest.fn();
jest.mock('../../services/monitoring/analytics', () => ({
  ...jest.requireActual('../../services/monitoring/analytics'),
  trackEvent: (...a: unknown[]) => mockTrack(...a),
}));

describe('sizeOfPhrase', () => {
  it.each([
    ['Banana', 'a banana'],
    ['Avocado', 'an avocado'],
    ['Apple', 'an apple'],
    ['Eggplant', 'an eggplant'],
    ['Bell pepper', 'a bell pepper'],
    ['Honeydew melon', 'a honeydew melon'],
    ['Poppy seed', 'a poppy seed'],
    ['  Lime ', 'a lime'],
  ])('%s → %s', (item, text) => {
    expect(sizeOfPhrase(item).text).toBe(text);
  });

  it('handles the sound, not just the letter', () => {
    expect(indefiniteArticle('unicorn')).toBe('a');
    expect(indefiniteArticle('hour')).toBe('an');
    expect(indefiniteArticle('onion')).toBe('an');
    expect(indefiniteArticle('one-pound bag')).toBe('a');
  });

  it('keeps the article and the noun apart for the bold item', () => {
    expect(sizeOfPhrase('Avocado')).toEqual({ article: 'an', noun: 'avocado', text: 'an avocado' });
  });

  it('every size item in weeks 3–40 gets a phrase', () => {
    for (const w of buildAllWeekDocs().filter((d) => d.week >= 3)) {
      expect(sizeOfPhrase(w.babySize).text).toMatch(/^an? [a-z]/);
    }
  });
});

describe('size list, weeks 3–40', () => {
  // §7 replacements for weeks 24, 26, 27 and 32 wait on the user's approval;
  // drop this list when they land, and the whole range must be unique.
  const AWAITING_SECTION_7 = [24, 26, 27, 32];

  it('has one unique item per week (apart from the §7 weeks)', () => {
    const items = buildAllWeekDocs()
      .filter((d) => d.week >= SIZE_COMPARISON_FIRST_WEEK && !AWAITING_SECTION_7.includes(d.week))
      .map((d) => d.babySize.toLowerCase());
    expect(new Set(items).size).toBe(items.length);
  });
});

describe('size picture map', () => {
  it('only has pictures for weeks 3–40', () => {
    for (const k of Object.keys(SIZE_COMPARISON_IMAGES).map(Number)) {
      expect(k).toBeGreaterThanOrEqual(SIZE_COMPARISON_FIRST_WEEK);
      expect(k).toBeLessThanOrEqual(SIZE_COMPARISON_LAST_WEEK);
    }
  });

  it('returns nothing outside 3–40 or for a week without art', () => {
    expect(getSizeComparisonImage(1)).toBeUndefined();
    expect(getSizeComparisonImage(2)).toBeUndefined();
    expect(getSizeComparisonImage(41)).toBeUndefined();
  });

  // Turn into a real test once the 38 pictures are in (spec §6.5).
  it.todo('has a picture for every week 3–40');
});

describe('which view shows (R9, R13)', () => {
  const load = (art: Record<number, number>) => {
    let mod!: typeof import('../../components/home/WeekPictures');
    jest.isolateModules(() => {
      jest.doMock('../../constants/sizeComparisonImages', () => ({
        ...jest.requireActual('../../constants/sizeComparisonImages'),
        getSizeComparisonImage: (w: number) => art[w],
      }));
      mod = require('../../components/home/WeekPictures');
    });
    return mod.resolveWeekView;
  };

  it('a week with a size picture offers the switch and keeps the choice', () => {
    const resolve = load({ 20: 1 });
    expect(resolve(20, 'size')).toEqual({ canSwitch: true, view: 'size' });
    expect(resolve(20, 'baby')).toEqual({ canSwitch: true, view: 'baby' });
  });

  it('no picture, weeks 1–2, or after the birth: Baby only, no switch', () => {
    const resolve = load({ 1: 1, 2: 1, 20: 1 });
    expect(resolve(21, 'size')).toEqual({ canSwitch: false, view: 'baby' });
    expect(resolve(2, 'size')).toEqual({ canSwitch: false, view: 'baby' });
    expect(resolve(20, 'size', true)).toEqual({ canSwitch: false, view: 'baby' });
  });
});

describe('hero label (R10)', () => {
  const { weekHeroA11yLabel } = require('../../components/home/WeekPictures');
  it('reads the week, the size, length and weight', () => {
    expect(weekHeroA11yLabel(20, { babySize: 'Banana', babyLength: '6.5 inches', babyWeight: '10.6 ounces' })).toBe(
      "Week 20 of 40. Your baby is about the size of a banana, 6.5 inches, 10.6 ounces. Opens this week's details."
    );
  });
  it('before the week info loads, and in weeks 1–2', () => {
    expect(weekHeroA11yLabel(20, null)).toBe("Week 20 of 40. Opens this week's details.");
    expect(weekHeroA11yLabel(2, { babySize: 'Not yet conceived' })).toBe(
      "Week 2 of 40. Your journey is just beginning. Opens this week's details."
    );
  });
});

describe('remembered view (R3, R15)', () => {
  beforeEach(async () => {
    __resetWeekHeroViewForTests();
    await AsyncStorage.clear();
    mockTrack.mockClear();
  });

  it('starts on Size, saves a change and records only the view', async () => {
    const { result } = await renderHook(() => useWeekHeroView());
    expect(result.current[0]).toBe('size');
    await act(async () => result.current[1]('baby'));
    expect(result.current[0]).toBe('baby');
    expect(await AsyncStorage.getItem('weekHero.view')).toBe('baby');
    expect(mockTrack).toHaveBeenCalledWith('week_hero_view_changed', { view: 'baby' });
    expect(cleanParams({ view: 'baby' })).toEqual({ view: 'baby' });
  });

  it('reads the saved view, and Home and the sheet share it', async () => {
    await AsyncStorage.setItem('weekHero.view', 'baby');
    const home = await renderHook(() => useWeekHeroView());
    const sheet = await renderHook(() => useWeekHeroView());
    await act(async () => {});
    expect(home.result.current[0]).toBe('baby');
    await act(async () => sheet.result.current[1]('size'));
    expect(home.result.current[0]).toBe('size');
  });

  it('ignores a bad stored value and setting the same view twice', async () => {
    await AsyncStorage.setItem('weekHero.view', 'fruit');
    const { result } = await renderHook(() => useWeekHeroView());
    await act(async () => {});
    expect(result.current[0]).toBe('size');
    await act(async () => result.current[1]('size'));
    expect(mockTrack).not.toHaveBeenCalled();
  });
});

describe('hero layout by window (Priya, short screens; Rosa, PR #17)', () => {
  const { heroLayout, SIZES } = require('../../components/home/WeekPictures');
  const { SPACE } = require('../../context/ThemeContext');

  it('iPhone SE (667 pt): disc 136, one step tighter gaps', () => {
    expect(heroLayout({ height: 667, fontScale: 1 })).toEqual({ size: { disc: 136 }, compact: true, gap: SPACE.md });
    expect(heroLayout({ height: 700, fontScale: 1 }).compact).toBe(true);
  });

  it('taller phones keep 168 and the full gaps', () => {
    expect(heroLayout({ height: 701, fontScale: 1 })).toEqual({ size: SIZES.hero, compact: false, gap: SPACE.lg });
    expect(heroLayout({ height: 852, fontScale: 1 }).size).toEqual({ disc: 168 });
  });

  it('large text on a tall screen: 128', () => {
    expect(heroLayout({ height: 852, fontScale: 1.2 })).toEqual({ size: { disc: 128 }, compact: false, gap: SPACE.lg });
  });

  it('large text on a short screen: 112 and two steps tighter (360×640 dp Android at 1.3)', () => {
    expect(heroLayout({ height: 640, fontScale: 1.3 })).toEqual({ size: { disc: 112 }, compact: true, gap: SPACE.sm });
    expect(heroLayout({ height: 667, fontScale: 1.1 }).size).toEqual({ disc: 112 });
    expect(heroLayout({ height: 640, fontScale: 1 }).size).toEqual({ disc: 136 });
  });
});

describe('interim baby art (PM ruling 2026-12-19, redraw in v1.1)', () => {
  const { getPregnancyGrowthImage } = require('../../constants/pregnancyGrowthImages');
  it('weeks 16 and 17 use the week-18 art; week 36 uses the week-37 art', () => {
    expect(getPregnancyGrowthImage(16)).toBe(getPregnancyGrowthImage(18));
    expect(getPregnancyGrowthImage(17)).toBe(getPregnancyGrowthImage(18));
    expect(getPregnancyGrowthImage(36)).toBe(getPregnancyGrowthImage(37));
  });
  it('the other weeks keep their own art', () => {
    const others = [...Array(40).keys()].map((i) => i + 1).filter((w) => ![16, 17, 36].includes(w));
    expect(new Set(others.map((w) => JSON.stringify(getPregnancyGrowthImage(w)))).size).toBe(others.length);
  });
});
