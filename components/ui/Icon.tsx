import React from 'react';
import Svg, { G, Path } from 'react-native-svg';
import { ThemeColors, useTheme } from '../../context/ThemeContext';
import { ICON_PATHS, type IconGlyph } from './iconPaths';

/**
 * The app's single icon set: Zamevi's own drawings (iconPaths.ts), always a line icon in
 * one weight. Selection is shown with colour, never with a filled variant. Every feature
 * has exactly one icon in this registry: screens never pick glyphs ad hoc.
 *
 * Keys are the app's semantic names (stored data and features use them); values are drawings.
 */
const REGISTRY = {
  // navigation & chrome
  home: 'house',
  grid: 'layout-grid',
  'calendar-clear': 'book-open',
  calendar: 'calendar-days',
  'calendar-number': 'calendar-days',
  'calendar-check': 'calendar-days',
  sparkles: 'sparkles',
  'person-circle': 'user',
  person: 'user',
  'chevron-back': 'chevron-left',
  'arrow-back': 'arrow-left',
  'chevron-forward': 'chevron-right',
  'chevron-down': 'chevron-down',
  close: 'x',
  add: 'plus',
  'add-circle': 'circle-plus',
  remove: 'minus',
  checkmark: 'check',
  'checkmark-circle': 'circle-check',
  'checkmark-done': 'check-check',
  checkbox: 'check-square',
  'ellipsis-horizontal': 'ellipsis',
  'ellipsis-horizontal-circle': 'circle-ellipsis',
  ellipse: 'circle',
  'radio-button-on': 'radio-on',
  'radio-button-off': 'circle',
  search: 'search',
  refresh: 'refresh',
  'arrow-up': 'arrow-up',
  'arrow-down': 'arrow-down',
  'arrow-up-circle': 'arrow-up',
  'arrow-undo': 'undo',
  create: 'pencil',
  'note-pencil': 'pencil',
  trash: 'trash-2',
  share: 'share-2',
  'share-social': 'share-2',
  download: 'download',
  print: 'printer',
  attach: 'clip',
  send: 'send',
  settings: 'gear',
  construct: 'gear',
  'log-out': 'log-out',
  'lock-closed': 'lock',
  'shield-checkmark': 'shield',
  key: 'key',
  eye: 'eye',
  'eye-off': 'eye-off',
  'information-circle': 'info',
  'help-circle': 'help',
  'alert-circle': 'circle-alert',
  notifications: 'bell',
  'notifications-off': 'bell-off',
  'mail-unread': 'mail',
  // profile: your email address
  mail: 'mail',
  'cloud-offline': 'cloud-off',
  'cloud-upload': 'cloud-up',
  cloud: 'cloud',
  cloudy: 'cloud',
  call: 'phone',
  location: 'pin',
  pricetag: 'tag',
  list: 'list',
  flag: 'flag',
  ban: 'ban',
  hourglass: 'hourglass',
  time: 'clock',
  'swap-horizontal': 'swap',
  star: 'star',
  play: 'play',
  pause: 'pause',
  stop: 'stop',
  'stop-circle': 'stop-circle',
  image: 'image',
  images: 'images',
  camera: 'camera',
  document: 'file-text',
  'document-text': 'file-text',
  clipboard: 'list-checks',
  book: 'book-open',
  'person-add': 'user-plus',
  people: 'users',
  chatbubble: 'message-circle',
  'chatbubble-ellipses': 'message-circle',
  chatbubbles: 'messages',
  heart: 'heart',
  business: 'hospital',
  leaf: 'leaf',
  happy: 'baby',
  baby: 'baby',
  // health & features — one icon per feature
  medkit: 'stethoscope',
  stethoscope: 'stethoscope',
  thermometer: 'thermometer',
  footsteps: 'footprints',
  timer: 'timer',
  'stats-chart': 'chart-line',
  analytics: 'trend',
  pulse: 'activity',
  heartbeat: 'activity',
  flask: 'flask',
  scan: 'scan',
  water: 'droplets',
  nutrition: 'milk',
  medical: 'syringe',
  bandage: 'bandage',
  walk: 'walk',
  body: 'body',
  moon: 'moon',
  bed: 'bed',
  'battery-dead': 'battery',
  flash: 'zap',
  flame: 'flame',
  sad: 'sad',
  scale: 'ruler',
  resize: 'ruler',
  barbell: 'dumbbell',
  shirt: 'shirt',
  'bag-handle': 'bag',
  car: 'car',
  fruit: 'apple-fruit',
  expand: 'expand',
  birthplan: 'file-heart',
  ruler: 'ruler',
  milk: 'milk',
} as const satisfies Record<string, IconGlyph>;

type Base = keyof typeof REGISTRY;
/** The `-outline` suffix is accepted for older call sites; both spellings draw the same line icon. */
export type IconName = Base | `${Base}-outline`;

/** The icon sizes for controls and rows. Illustrative icons (IconTile, DuoIcon) scale with their tile. */
export const ICON_SIZE = { sm: 16, button: 18, md: 20, lg: 22, xl: 28 } as const;

/** Snap any requested size to one of the allowed sizes, so sizes can't drift per screen. */
export const snap = (s: number) =>
  s <= 17 ? ICON_SIZE.sm : s <= 18 ? ICON_SIZE.button : s <= 20 ? ICON_SIZE.md : s <= 24 ? ICON_SIZE.lg : ICON_SIZE.xl;

/**
 * For icon sizes computed from a container (icon buttons, checkboxes): 16 / 20 / 22 steps.
 * 18 is reserved for an explicit request (button icons).
 */
export const containerIconSize = (s: number) => (s <= 17 ? ICON_SIZE.sm : s <= 20 ? ICON_SIZE.md : ICON_SIZE.lg);

const glyphOf = (name: IconName) => ICON_PATHS[REGISTRY[(name.endsWith('-outline') ? name.slice(0, -8) : name) as Base] ?? 'circle'];

export interface IconProps {
  name: IconName;
  /** Snapped to 16 / 18 / 20 / 22 / 28. Defaults to 20. */
  size?: number;
  color?: string;
  /** Fill the drawing's shape with the same colour (a liked heart). */
  filled?: boolean;
  /** Line width on the 24 grid. */
  weight?: number;
  style?: any;
  testID?: string;
  /** Icons are decorative by default; label only standalone meaningful icons. */
  accessibilityLabel?: string;
}

export function Icon({ name, size = ICON_SIZE.md, color, filled, weight = 1.7, style, testID, accessibilityLabel }: IconProps) {
  const { colors } = useTheme();
  const glyph = glyphOf(name);
  const px = snap(size);
  const stroke = color ?? colors.textPrimary;
  return (
    <Svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      style={style}
      testID={testID ?? `icon-${name.replace(/-outline$/, '')}`}
      // Only when labelled: on web a plain `accessible={false}` reaches the DOM and React warns.
      {...(accessibilityLabel ? { accessible: true, accessibilityLabel } : null)}
    >
      {filled && glyph.shape ? <Path d={glyph.shape} fill={stroke} /> : null}
      <Path
        d={glyph.line}
        fill="none"
        stroke={stroke}
        // Dots drawn as zero-length lines need a wider pen to read as dots.
        strokeWidth={glyph === ICON_PATHS.ellipsis ? 2.8 : weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The illustrative version: ink line over a soft colour shape printed slightly off it. Any size. */
export function DuoIcon({ name, size, shape, line = 'textPrimary' }: { name: IconName; size: number; shape: keyof ThemeColors; line?: keyof ThemeColors }) {
  const { colors } = useTheme();
  const glyph = glyphOf(name);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={{ overflow: 'visible' }}>
      {glyph.shape ? (
        <G transform="translate(1.5 1.4)">
          <Path d={glyph.shape} fill={colors[shape]} />
        </G>
      ) : null}
      <Path
        d={glyph.line}
        fill="none"
        stroke={colors[line]}
        strokeWidth={size > 40 ? 1.25 : 1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Google's "G" for the sign-in button (their mark, not one of our icons). */
export function GoogleIcon({ size = 18, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color ?? colors.textPrimary}
        d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
      />
    </Svg>
  );
}

/** True if a string is a known icon name (for data-driven icons). */
export const isIconName = (s: string): s is IconName =>
  (s.endsWith('-outline') ? s.slice(0, -8) : s) in REGISTRY;
