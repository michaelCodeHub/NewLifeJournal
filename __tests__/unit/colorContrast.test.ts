/**
 * WCAG AA for the key colour pairs (docs/research/COLOR_SCHEME_RESEARCH.md §5, 2026-12 contrast pass).
 * 4.5 : 1 for normal text, 3 : 1 for large text (≥ 24 px, or ≥ 18.66 px bold).
 */
import { DARK_COLORS, LIGHT_COLORS } from '../../context/ThemeContext';

type RGB = [number, number, number];
const parse = (c: string): { rgb: RGB; a: number } => {
  if (c.startsWith('#')) return { rgb: [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB, a: 1 };
  const [r, g, b, a = '1'] = c.replace(/rgba?\(|\)/g, '').split(',').map((v) => v.trim());
  return { rgb: [Number(r), Number(g), Number(b)], a: Number(a) };
};
/** `fg` (possibly translucent) composited over the opaque `bg`. */
const over = (fg: string, bg: string): string => {
  const f = parse(fg);
  const b = parse(bg).rgb;
  const mix = f.rgb.map((v, i) => Math.round(v * f.a + b[i] * (1 - f.a)));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};
const luminance = (c: string) => {
  const [r, g, b] = parse(c).rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (fg: string, bg: string) => {
  const [hi, lo] = [luminance(over(fg, bg)), luminance(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const AA = 4.5;
const AA_LARGE = 3;

describe('contrast helper', () => {
  it('matches known values', () => {
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
    expect(contrast('#FFFFFF', '#237D83')).toBeCloseTo(4.85, 1);
  });
});

describe('light theme text', () => {
  const L = LIGHT_COLORS;
  it.each([
    ['textPrimary', L.textPrimary],
    ['textSecondary', L.textSecondary],
    ['textMuted', L.textMuted],
    ['green', L.green],
    ['orange', L.orange],
    ['red', L.red],
    ['gold', L.gold],
    ['plum', L.plum],
    ['blue', L.blue],
    ['primaryDark (links)', L.primaryDark],
  ])('%s passes AA on background and card', (_name, fg) => {
    expect(contrast(fg, L.background)).toBeGreaterThanOrEqual(AA);
    expect(contrast(fg, L.card)).toBeGreaterThanOrEqual(AA);
  });

  it.each([
    ['green', L.green, L.greenTint],
    ['orange', L.orange, L.orangeTint],
    ['gold', L.gold, L.goldTint],
    ['blue', L.blue, L.blueTint],
    ['plum', L.plum, L.plumTint],
    ['primaryDark (tinted button, rose pill)', L.primaryDark, L.primaryLight],
  ])('%s passes AA on its own tint (pills, tiles)', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(AA);
  });

  it('buttons: onPrimary on primaryDark', () => {
    expect(contrast(L.onPrimary, L.primaryDark)).toBeGreaterThanOrEqual(AA);
  });
});

describe('dark theme text', () => {
  const D = DARK_COLORS;
  it.each([
    ['textPrimary', D.textPrimary],
    ['textSecondary', D.textSecondary],
    ['textMuted', D.textMuted],
    ['green', D.green],
    ['orange', D.orange],
    ['red', D.red],
    ['gold', D.gold],
  ])('%s passes AA on background and surface', (_name, fg) => {
    expect(contrast(fg, D.background)).toBeGreaterThanOrEqual(AA);
    expect(contrast(fg, D.surface)).toBeGreaterThanOrEqual(AA);
  });

  it('buttons: onPrimary on primaryDark', () => {
    expect(contrast(D.onPrimary, D.primaryDark)).toBeGreaterThanOrEqual(AA);
  });
});

describe.each([
  ['light', LIGHT_COLORS],
  ['dark', DARK_COLORS],
])('%s theme: Zamevi surfaces', (_name, c) => {
  it('filled buttons, selected chips and your chat bubble', () => {
    expect(contrast(c.onAction, c.action)).toBeGreaterThanOrEqual(AA);
  });

  it('text and secondary text on every hill and pastel card', () => {
    for (const tint of [c.primaryLight, c.greenTint, c.orangeTint, c.goldTint, c.blueTint, c.plumTint]) {
      expect(contrast(c.textPrimary, tint)).toBeGreaterThanOrEqual(AA);
      expect(contrast(c.textSecondary, tint)).toBeGreaterThanOrEqual(AA);
    }
  });

  it('the urgent alert: text on solid red', () => {
    expect(contrast(c.onRed, c.red)).toBeGreaterThanOrEqual(AA);
  });

  it('the bottom bar: icons on the dark pill, and the selected icon on rose', () => {
    expect(contrast(c.tabBarIcon, c.tabBar)).toBeGreaterThanOrEqual(AA_LARGE);
    expect(contrast(c.onRose, c.primary)).toBeGreaterThanOrEqual(AA_LARGE);
  });
});
