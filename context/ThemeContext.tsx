import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { useColorScheme, Platform, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Zamevi design system: "calm daylight".
 *
 * Warm near-white canvas, white cards that lift softly off it, Outfit in light and
 * semibold, near-black ink for the things you press, one rose accent, and six pastel
 * families that each belong to one kind of entry (docs: components/ui/README.md).
 *
 * Rules:
 *  - Screens never use hex literals. Everything comes from `colors`.
 *  - Text sizes come from `type`, spacing from `space`, corners from `radius`.
 *  - Filled buttons are `action` with `onAction`. Links and selected details use
 *    `primaryDark` (deep rose, AA on every surface). `primary` is the bright rose
 *    accent: icons on it use `onRose`, never white.
 *  - A family is three tokens: `xTint` (fill), `xMid` (shapes, charts), `x` (text).
 */

export type ThemeMode = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeColors {
  // Canvas & surfaces
  background: string;       // app canvas, sheets
  surface: string;          // cards, fields, round buttons
  card: string;             // content cards (same as surface: they lift with a shadow)
  surfaceSecondary: string; // sunk fills: segmented controls, soft buttons, pressed rows
  surfaceTertiary: string;  // skeletons, tracks
  overlay: string;          // sheet backdrop
  // Text
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  // Actions
  action: string;           // filled buttons, selected chips
  onAction: string;
  // Brand
  primary: string;          // rose accent: selected tab, markers, dots
  primaryMid: string;       // softer rose: charts, rings
  primaryLight: string;     // peony tint fill
  primaryDark: string;      // deep rose: links, text on the tint
  onPrimary: string;        // text/icons on primaryDark
  onRose: string;           // icons on `primary`
  // Families: tint (fill), mid (shapes, charts), and the text colour
  green: string;
  greenMid: string;
  greenTint: string;
  orange: string;
  orangeMid: string;
  orangeTint: string;
  red: string;
  redMid: string;
  redTint: string;
  onRed: string;            // text on a solid `red` (urgent alerts)
  gold: string;
  goldMid: string;
  goldTint: string;
  plum: string;
  plumMid: string;
  plumTint: string;
  blue: string;
  blueMid: string;
  blueTint: string;
  // Lines
  border: string;
  borderStrong: string;
  shadow: string;
  // Bottom bar: the same dark pill in both themes
  tabBar: string;
  tabBarIcon: string;
  // The unfilled part of a ring that sits on a tint
  ringTrack: string;
  switchOn: string;         // track of a switch that is on (white thumb)
  // Touch feedback (Android ripple): the pressed state layer on surfaces and on filled buttons.
  ripple: string;
  rippleOnPrimary: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#FFFBFA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  surfaceSecondary: '#F6F0F1',
  surfaceTertiary: '#EEE5E8',
  overlay: 'rgba(28, 23, 32, 0.42)',
  textPrimary: '#1C1720',
  textSecondary: '#6B6271',
  textMuted: '#6B6271',
  action: '#1C1720',
  onAction: '#FFFFFF',
  primary: '#F4587F',
  primaryMid: '#F7849D',
  primaryLight: '#FFE0E6',
  primaryDark: '#9C1F45',
  onPrimary: '#FFFFFF',
  onRose: '#1C1720',
  green: '#30601F',
  greenMid: '#8CCB74',
  greenTint: '#E2F3D8',
  orange: '#874508',
  orangeMid: '#F9AE6B',
  orangeTint: '#FFE8D1',
  red: '#B3261E',
  redMid: '#E8776F',
  redTint: '#FDE4E1',
  onRed: '#FFFFFF',
  gold: '#6B5100',
  goldMid: '#F4CE4D',
  goldTint: '#FFF2BD',
  plum: '#4F3BA3',
  plumMid: '#A79BF0',
  plumTint: '#E9E5FE',
  blue: '#17597A',
  blueMid: '#7CC8E6',
  blueTint: '#DAF0FA',
  border: '#EEE5E8',
  borderStrong: '#E2D6DB',
  shadow: '#3C1E2D',
  tabBar: '#1C1720',
  tabBarIcon: '#FFFFFF',
  ringTrack: '#FFFFFF',
  switchOn: '#30601F',
  ripple: 'rgba(28, 23, 32, 0.10)', // textPrimary @ 10%
  rippleOnPrimary: 'rgba(255, 255, 255, 0.20)', // onAction @ 20%
};

export const DARK_COLORS: ThemeColors = {
  background: '#141117',
  surface: '#211C26',
  card: '#211C26',
  surfaceSecondary: '#2C2632',
  surfaceTertiary: '#3A3341',
  overlay: 'rgba(0, 0, 0, 0.6)',
  textPrimary: '#F8F4F8',
  textSecondary: '#BCB2C1',
  textMuted: '#BCB2C1',
  action: '#FFFFFF',
  onAction: '#1C1720',
  primary: '#FF7D9B',
  primaryMid: '#E87892',
  primaryLight: '#472033',
  primaryDark: '#FFC6D8',
  onPrimary: '#1C1720',
  onRose: '#1C1720',
  green: '#C2E8AF',
  greenMid: '#7DB868',
  greenTint: '#26381E',
  orange: '#FFD5AC',
  orangeMid: '#E09A5A',
  orangeTint: '#452C16',
  red: '#FFB4AB',
  redMid: '#E0776E',
  redTint: '#4A1D1A',
  onRed: '#4A0906',
  gold: '#FBE59A',
  goldMid: '#CFAC38',
  goldTint: '#3D3212',
  plum: '#D6CCFF',
  plumMid: '#8D80DC',
  plumTint: '#2E2850',
  blue: '#BFE1F8',
  blueMid: '#5FAFD0',
  blueTint: '#183644',
  border: '#3A3341',
  borderStrong: '#4A4252',
  shadow: '#000000',
  tabBar: '#322B39',
  tabBarIcon: '#FFFFFF',
  ringTrack: 'rgba(255, 255, 255, 0.13)',
  switchOn: '#5E9A45',
  ripple: 'rgba(248, 244, 248, 0.12)', // textPrimary @ 12%
  rippleOnPrimary: 'rgba(28, 23, 32, 0.16)', // onAction @ 16%
};

// ---------------------------------------------------------------- typography

export const FONT = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

const t = (family: string, size: number, lineHeight: number, letterSpacing = 0): TextStyle => ({
  fontFamily: family,
  fontSize: size,
  lineHeight,
  letterSpacing,
});

/** One type scale for the whole app. Use these, never ad-hoc fontSize. */
export const TYPE = {
  display: t(FONT.semibold, 32, 38, -0.5),
  // Pairs with `display`: "Hello, **Maya**", "Know what **this week brings**".
  displayLight: t(FONT.light, 32, 38, -0.5),
  largeTitle: t(FONT.semibold, 34, 40, -0.5),
  title1: t(FONT.semibold, 28, 34, -0.4),
  title: t(FONT.semibold, 24, 30, -0.3),
  title2: t(FONT.semibold, 20, 26, -0.1),
  headline: t(FONT.semibold, 17, 22),
  body: t(FONT.regular, 16, 22),
  bodyMedium: t(FONT.semibold, 16, 21),
  callout: t(FONT.regular, 15, 21),
  calloutMedium: t(FONT.semibold, 15, 20),
  footnote: t(FONT.regular, 13, 18),
  caption: t(FONT.medium, 13, 17),
  overline: t(FONT.semibold, 13, 17),
  number: t(FONT.semibold, 24, 29, -0.3),
  // The counters of the kick counter, contraction timer and charts.
  numberLarge: t(FONT.semibold, 44, 50, -1),
  // Button labels.
  labelLarge: t(FONT.semibold, 15, 20),
  buttonLarge: t(FONT.semibold, 16, 22),
} as const;

export type TypeVariant = keyof typeof TYPE;

// ------------------------------------------------------------ spacing/radius

export const SPACE = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const RADIUS = { xs: 10, sm: 14, md: 18, lg: 22, xl: 26, xxl: 30, sheet: 36, pill: 999 } as const;

/** Control heights. Every one is a comfortable touch target (>= 44) except `buttonSm`, which gets hitSlop. */
export const CONTROL = { input: 54, buttonLg: 56, buttonMd: 48, buttonSm: 38, segment: 44, chip: 44, row: 60 } as const;

/** Screen side gutter. */
export const GUTTER = 20;

/** The floating bottom bar: its height, and the gap under it (above the home-indicator inset). */
export const TAB_BAR = { height: 64, bottom: 14 } as const;
/** Bottom padding a tab screen needs so its last item scrolls clear of the bar (add the safe-area inset). */
export const TAB_BAR_CLEARANCE = TAB_BAR.height + TAB_BAR.bottom + 30;

/* ---------------------------------------------------- component tokens (kit) */

type Size3 = { lg: number; md: number; sm: number };

/**
 * Shape, size and behaviour tokens for the kit components. The look (heights, corners,
 * type) is the same on every platform: that is the Zamevi design. What differs is how a
 * platform behaves: presses, corner curves, where banners appear, touch-target sizes.
 * Components read them with `kit()`, never hard-code per-platform styles.
 */
export interface KitTokens {
  /**
   * Press feedback: `scale` = shrink + slight dim (web, Android); `ripple` = Material
   * ripple (colors.ripple, unused); `highlight` = iOS: the control dims, rows grey out.
   */
  touch: 'scale' | 'ripple' | 'highlight';
  /** iOS draws rounded corners as continuous curves (squircles); elsewhere plain arcs. */
  cornerCurve: 'circular' | 'continuous';
  button: {
    height: Size3;
    radius: Size3;
    paddingX: Size3;
    text: { lg: TypeVariant; md: TypeVariant; sm: TypeVariant };
    iconSize: Size3;
    /** Text colour of the `secondary` (outlined) button. */
    outlinedText: keyof ThemeColors;
    /** Text colour of the `ghost` (text) button. */
    textButtonText: keyof ThemeColors;
    /** Minimum touch target; smaller buttons get the rest as hit slop. 0 = the original slop. */
    touchTarget: number;
  };
  field: {
    height: number;
    radius: number;
    focusedBorderWidth: number;
    multilineMinHeight: number;
    /** Material: hint as supporting text under the field (error replaces it). */
    supportingTextBelow: boolean;
  };
  card: { radius: number };
  chip: { height: number; radius: number };
  pill: { radius: number };
  sheet: { radius: number };
  row: { minHeight: number; twoLineMinHeight: number; paddingVertical: number };
  toast: { radius: number; minHeight: number; /** iOS shows banners from the top. */ position: 'bottom' | 'top' };
  header: {
    barHeight: number;
    barTitle: TypeVariant;
    backIcon: 'chevron-back';
    actionSize: number;
    actionRadius: number;
    /** iOS: a tab's large title gives way to a small centred title (and a hairline) as you scroll. */
    collapse: boolean;
  };
  empty: { iconSize: number };
}

export const KIT_DEFAULT: KitTokens = {
  touch: 'scale',
  cornerCurve: 'circular',
  button: {
    height: { lg: CONTROL.buttonLg, md: CONTROL.buttonMd, sm: CONTROL.buttonSm },
    radius: { lg: RADIUS.pill, md: RADIUS.pill, sm: RADIUS.pill },
    paddingX: { lg: 24, md: 20, sm: 16 },
    text: { lg: 'buttonLarge', md: 'labelLarge', sm: 'labelLarge' },
    iconSize: { lg: 20, md: 18, sm: 18 },
    outlinedText: 'textPrimary',
    textButtonText: 'primaryDark',
    touchTarget: 44,
  },
  field: { height: CONTROL.input, radius: RADIUS.md, focusedBorderWidth: 1.5, multilineMinHeight: 96, supportingTextBelow: false },
  card: { radius: RADIUS.xl },
  chip: { height: CONTROL.chip, radius: RADIUS.pill },
  pill: { radius: RADIUS.pill },
  sheet: { radius: RADIUS.sheet },
  row: { minHeight: CONTROL.row, twoLineMinHeight: 68, paddingVertical: 10 },
  toast: { radius: RADIUS.pill, minHeight: 44, position: 'bottom' },
  header: { barHeight: 60, barTitle: 'title2', backIcon: 'chevron-back', actionSize: 44, actionRadius: 16, collapse: false },
  empty: { iconSize: 64 },
};

/**
 * iPhone: the Zamevi look with iOS behaviour. Continuous (squircle) corners, presses that
 * dim instead of shrink, banners from the top, and large tab titles that collapse as you scroll.
 */
export const KIT_IOS: KitTokens = {
  ...KIT_DEFAULT,
  touch: 'highlight',
  cornerCurve: 'continuous',
  toast: { ...KIT_DEFAULT.toast, position: 'top' },
  header: { ...KIT_DEFAULT.header, collapse: true },
};

/**
 * Android: the Zamevi look with Material behaviour. 48dp touch targets, a 2dp outline on the
 * focused field, and the hint / error as supporting text under it. No ripple: the grey
 * Material ripple was not wanted, so presses scale + dim.
 */
export const KIT_ANDROID: KitTokens = {
  ...KIT_DEFAULT,
  button: { ...KIT_DEFAULT.button, touchTarget: 48 },
  field: { ...KIT_DEFAULT.field, focusedBorderWidth: 2, supportingTextBelow: true },
};

/** The kit tokens for this platform (read at render time). */
export const kit = (): KitTokens =>
  Platform.OS === 'android' ? KIT_ANDROID : Platform.OS === 'ios' ? KIT_IOS : KIT_DEFAULT;

/** iOS continuous (squircle) corners; nothing elsewhere, so web and Android styles are untouched. */
export const cornerCurveStyle = (): ViewStyle =>
  kit().cornerCurve === 'continuous' ? { borderCurve: 'continuous' } : {};

/**
 * The soft lift under cards and round buttons (level 1) and floating things (level 2).
 * None in dark mode: there a hairline does the work (see Card).
 */
export const elevation = (isDark: boolean, level: 0 | 1 | 2 = 1): ViewStyle => {
  if (isDark || level === 0) return {};
  // Platform.OS is read at call time (like kit()), so each platform's look is testable.
  if (Platform.OS === 'ios') {
    return {
      shadowColor: LIGHT_COLORS.shadow,
      shadowOpacity: level === 1 ? 0.07 : 0.16,
      shadowRadius: level === 1 ? 10 : 20,
      shadowOffset: { width: 0, height: level === 1 ? 5 : 10 },
    };
  }
  // Android: a hairline edge, not `elevation`. Android draws elevation shadows outside the
  // page's fade/slide, so they flashed as dark boxes when moving between screens.
  if (Platform.OS === 'android') return { borderWidth: StyleSheet.hairlineWidth, borderColor: LIGHT_COLORS.border };
  // react-native-web
  return {
    boxShadow:
      level === 1
        ? '0 1px 2px rgba(60,30,45,0.05), 0 6px 20px rgba(60,30,45,0.06)'
        : '0 12px 32px rgba(60,30,45,0.16)',
  } as ViewStyle;
};

// ------------------------------------------------------------------- context

export interface Theme {
  colors: ThemeColors;
  type: typeof TYPE;
  space: typeof SPACE;
  radius: typeof RADIUS;
  isDark: boolean;
}

const THEME_STORAGE_KEY = 'app_theme_mode';

interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  colors: ThemeColors;
  theme: Theme;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
  /** False until the saved appearance has been read, so the first frame never shows the wrong theme. */
  ready: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setThemeModeState(saved);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_STORAGE_KEY, mode).catch(() => {});
  }, []);

  const resolvedTheme: ResolvedTheme =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;
  const isDark = resolvedTheme === 'dark';

  const value = useMemo<ThemeContextType>(() => {
    const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
    return {
      themeMode,
      resolvedTheme,
      colors,
      theme: { colors, type: TYPE, space: SPACE, radius: RADIUS, isDark },
      setThemeMode,
      isDark,
      ready,
    };
  }, [themeMode, resolvedTheme, isDark, setThemeMode, ready]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
};

/**
 * Build a StyleSheet from the theme once per theme change (not every render).
 *   const styles = useThemedStyles(makeStyles);
 *   const makeStyles = ({ colors, space }: Theme) => StyleSheet.create({...});
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const { theme } = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
