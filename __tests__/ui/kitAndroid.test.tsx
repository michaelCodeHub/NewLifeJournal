import React from 'react';
import { Platform, processColor, StyleSheet, Text as RNText } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { DARK_COLORS, LIGHT_COLORS, ThemeProvider } from '../../context/ThemeContext';
import { PressableScale } from '../../components/ui';

/**
 * The kit on Android (Material 3 tokens). Platform.OS is switched for each test;
 * the components read kit() at render time. iOS / web are covered by kitLook.test.tsx.
 */

jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const React = require('react');
  const Mock = ({ children, ...props }: { children?: React.ReactNode }) => React.createElement('MockKeyboardAvoidingView', props, children);
  return { __esModule: true, default: Mock };
});

type Scheme = 'light' | 'dark';
let mockPhoneScheme: Scheme = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockPhoneScheme }));

let restoreOS: { restore: () => void } | null = null;
beforeEach(async () => {
  restoreOS = jest.replaceProperty(Platform, 'OS', 'android');
  mockPhoneScheme = 'light';
  await AsyncStorage.clear();
});
afterEach(() => restoreOS?.restore());

export async function renderAndroid(ui: React.ReactElement, app: Scheme = 'light') {
  await AsyncStorage.setItem('app_theme_mode', app);
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}
export const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) ?? {};
/** The native ripple React Native puts on the host view for android_ripple. */
export const rippleOf = (node: { props: Record<string, any> }) =>
  (node.props.nativeBackgroundAndroid ?? node.props.nativeForegroundAndroid) as { type: string; color: unknown } | undefined;

describe('touch feedback (PressableScale)', () => {
  it('no ripple on Android: presses scale + dim like iOS, in light and dark', async () => {
    for (const scheme of ['light', 'dark'] as const) {
      const r = await renderAndroid(
        <PressableScale accessibilityLabel="Tap" onPress={() => {}} style={{ borderRadius: 12 }}>
          <RNText>Tap</RNText>
        </PressableScale>,
        scheme
      );
      const node = screen.getByLabelText('Tap');
      expect(rippleOf(node)).toBeUndefined();
      const style = flat(node);
      expect(style.transform).toEqual([{ scale: 1 }]); // the press animation (at rest)
      expect(style.opacity).toBe(1);
      expect(style.overflow).toBeUndefined();
      await r.unmount();
    }
  });
});

describe('Button (Material 3)', () => {
  const { Button } = require('../../components/ui') as typeof import('../../components/ui');

  it.each([
    ['lg', 48],
    ['md', 40],
    ['sm', 32],
  ] as const)('%s: %idp, fully rounded, labelLarge in Inter', async (size, height) => {
    await renderAndroid(<Button title="Save" size={size} onPress={() => {}} />);
    const node = screen.getByLabelText('Save');
    const style = flat(node);
    expect(style.height).toBe(height);
    expect(style.borderRadius).toBeGreaterThanOrEqual(height / 2);
    expect(flat(screen.getByText('Save'))).toMatchObject({ fontFamily: 'Inter_500Medium', fontSize: 14, letterSpacing: 0.1 });
  });

  it('button icons are the Material 3 18dp size', async () => {
    await renderAndroid(<Button title="Add" icon="add" onPress={() => {}} />);
    const glyphs = screen.container.queryAll((n) => n.type === 'Text' && flat(n).fontFamily === 'ionicons');
    expect(glyphs.map((g) => flat(g).fontSize)).toEqual([18]);
  });

  it('small buttons reach the 48dp touch target through hit slop', async () => {
    await renderAndroid(<Button title="Small" size="sm" onPress={() => {}} />);
    expect(screen.getByLabelText('Small').props.hitSlop).toBe(8);
  });

  it('filled = primaryDark with onPrimary text, no ripple', async () => {
    await renderAndroid(<Button title="Filled" onPress={() => {}} />);
    const node = screen.getByLabelText('Filled');
    expect(flat(node).backgroundColor).toBe(LIGHT_COLORS.primaryDark);
    expect(flat(screen.getByText('Filled')).color).toBe(LIGHT_COLORS.onPrimary);
    expect(rippleOf(node)).toBeUndefined(); // no grey ripple
  });

  it('outlined (secondary) and text (ghost) buttons use the brand colour for their label', async () => {
    await renderAndroid(
      <>
        <Button title="Outlined" variant="secondary" onPress={() => {}} />
        <Button title="Text" variant="ghost" onPress={() => {}} />
      </>
    );
    expect(flat(screen.getByText('Outlined')).color).toBe(LIGHT_COLORS.primaryDark);
    expect(flat(screen.getByLabelText('Outlined')).borderColor).toBe(LIGHT_COLORS.borderStrong);
    expect(flat(screen.getByText('Text')).color).toBe(LIGHT_COLORS.primaryDark);
    expect(rippleOf(screen.getByLabelText('Text'))).toBeUndefined();
  });
});

describe('Fields (Material 3 outlined)', () => {
  const { TextField, SelectField } = require('../../components/ui') as typeof import('../../components/ui');

  it('48dp (same as the large button), 12dp corners, 1dp outline that turns 2dp primaryDark on focus without moving the text', async () => {
    await renderAndroid(<TextField label="Name" placeholder="Your name" value="" onChangeText={() => {}} />);
    const input = screen.getByPlaceholderText('Your name');
    const wrap = screen.container.queryAll((n) => flat(n).minHeight === 48 && flat(n).borderRadius === 12);
    expect(wrap.length).toBeGreaterThan(0);
    const before = flat(wrap[0]);
    expect(before).toMatchObject({ borderWidth: 1, borderColor: LIGHT_COLORS.borderStrong, paddingHorizontal: 11 });
    await fireEvent(input, 'focus');
    const after = flat(screen.container.queryAll((n) => flat(n).minHeight === 48 && flat(n).borderRadius === 12)[0]);
    expect(after).toMatchObject({ borderWidth: 2, borderColor: LIGHT_COLORS.primaryDark, paddingHorizontal: 10 });
  });

  it('hint is supporting text under the field; an error replaces it (and is announced)', async () => {
    await renderAndroid(
      <>
        <TextField label="Weight" hint="In kilograms" value="" onChangeText={() => {}} />
        <TextField label="Blood pressure" hint="Like 120/80" error="Use the format 120/80" value="12" onChangeText={() => {}} />
      </>
    );
    expect(flat(screen.getByText('In kilograms'))).toMatchObject({ color: LIGHT_COLORS.textSecondary, paddingHorizontal: 16 });
    expect(screen.queryByText('Like 120/80')).toBeNull();
    const error = screen.getByText('Use the format 120/80');
    expect(flat(error).color).toBe(LIGHT_COLORS.red);
    expect(error.props.accessibilityLiveRegion).toBe('polite');
  });

  it('SelectField uses the same outlined box', async () => {
    await renderAndroid(<SelectField label="Type" value="Checkup" onPress={() => {}} />);
    expect(flat(screen.getByLabelText('Type: Checkup'))).toMatchObject({ minHeight: 48, borderRadius: 12 });
  });
});

describe('Card, ListRow, EmptyState (Material 3)', () => {
  const { Card, ListRow, EmptyState } = require('../../components/ui') as typeof import('../../components/ui');

  it('cards: 12dp corners, tonal fill; raised = 1dp outline with no shadow', async () => {
    await renderAndroid(
      <>
        <Card accessibilityLabel="plain" onPress={() => {}}>
          <RNText>plain</RNText>
        </Card>
        <Card accessibilityLabel="raised" tone="raised" onPress={() => {}}>
          <RNText>raised</RNText>
        </Card>
      </>
    );
    expect(flat(screen.getByLabelText('plain'))).toMatchObject({ borderRadius: 12, borderWidth: 0, backgroundColor: LIGHT_COLORS.card });
    const raised = flat(screen.getByLabelText('raised'));
    expect(raised).toMatchObject({ borderRadius: 12, borderWidth: 1, borderColor: LIGHT_COLORS.border });
    expect(raised.elevation).toBeUndefined();
    expect(raised.shadowOpacity).toBeUndefined();
  });

  it('list rows: 56dp one-line, 72dp two-line', async () => {
    await renderAndroid(
      <>
        <ListRow title="One line" onPress={() => {}} />
        <ListRow title="Two lines" subtitle="Subtitle" onPress={() => {}} />
      </>
    );
    // The row bodies (they carry the right padding), in render order.
    const heights = screen.container.queryAll((n) => flat(n).minHeight !== undefined && flat(n).paddingRight === 16).map((n) => flat(n).minHeight);
    expect(heights).toEqual([56, 72]);
  });

  it('empty state: icon in a 64dp round tonal container', async () => {
    await renderAndroid(<EmptyState icon="calendar-outline" title="Nothing yet" />);
    const circle = screen.container.queryAll((n) => flat(n).width === 64 && flat(n).borderRadius === 32);
    expect(circle).toHaveLength(1);
    expect(flat(circle[0]).backgroundColor).toBe(LIGHT_COLORS.primaryLight);
  });
});

describe('Chip and Pill (Material 3)', () => {
  const { Chip, Pill } = require('../../components/ui') as typeof import('../../components/ui');

  it('chips: 32dp, 8dp corners; selected = tonal fill without an outline', async () => {
    await renderAndroid(
      <>
        <Chip label="Off" onPress={() => {}} />
        <Chip label="On" selected onPress={() => {}} />
      </>
    );
    const chips = screen.container.queryAll((n) => flat(n).height === 32 && flat(n).borderRadius === 8);
    expect(chips).toHaveLength(2);
    expect(flat(chips[0])).toMatchObject({ backgroundColor: LIGHT_COLORS.surface, borderColor: LIGHT_COLORS.borderStrong });
    expect(flat(chips[1])).toMatchObject({ backgroundColor: LIGHT_COLORS.primaryLight, borderColor: LIGHT_COLORS.primaryLight });
  });

  it('status pills: 8dp corners', async () => {
    await renderAndroid(<Pill label="Done" tone="green" />);
    const pill = screen.container.queryAll((n) => flat(n).backgroundColor === LIGHT_COLORS.greenTint);
    expect(flat(pill[0]).borderRadius).toBe(8);
  });
});

describe('Toast (compact pill)', () => {
  const { ToastProvider, useToast } = require('../../components/ui') as typeof import('../../components/ui');
  const { act } = require('@testing-library/react-native');

  it('a small light pill with a hairline and a soft shadow, not a dark snackbar', async () => {
    let show: (m: string) => void = () => {};
    const Grab = () => {
      show = useToast().show;
      return null;
    };
    await renderAndroid(
      <ToastProvider>
        <Grab />
      </ToastProvider>
    );
    jest.useFakeTimers();
    try {
      await act(async () => show('Saved'));
      const toast = screen.container.queryAll((n) => n.props.accessibilityLiveRegion === 'polite' && flat(n).maxWidth === 360)[0];
      expect(flat(toast)).toMatchObject({ borderRadius: 999, minHeight: 36, backgroundColor: LIGHT_COLORS.surface, borderColor: LIGHT_COLORS.border });
      expect(flat(screen.getByText('Saved'))).toMatchObject({ color: LIGHT_COLORS.textPrimary, fontSize: 13 });
      await act(async () => jest.runOnlyPendingTimers());
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Sheet (Material 3, visual only)', () => {
  const { Sheet } = require('../../components/ui') as typeof import('../../components/ui');

  it('28dp top corners', async () => {
    await renderAndroid(
      <Sheet visible onClose={() => {}} title="Sheet">
        <RNText>Body</RNText>
      </Sheet>
    );
    const sheet = screen.container.queryAll((n) => flat(n).borderTopLeftRadius !== undefined);
    expect(flat(sheet[0])).toMatchObject({ borderTopLeftRadius: 28, borderTopRightRadius: 28 });
  });
});

describe('Header and tab bar (Material 3)', () => {
  const { Header, HeaderAction } = require('../../components/ui') as typeof import('../../components/ui');
  const TabBar = require('../../components/TabBar').default as React.ComponentType<any>;

  it('top app bar: 64dp, titleLarge (Inter), arrow back, 40dp round icon buttons, no ripple', async () => {
    await renderAndroid(<Header title="Visits" variant="bar" right={<HeaderAction name="add" onPress={() => {}} accessibilityLabel="Add" />} />);
    expect(screen.container.queryAll((n) => flat(n).height === 64 && flat(n).flexDirection === 'row')).toHaveLength(1);
    expect(flat(screen.getByText('Visits'))).toMatchObject({ fontFamily: 'Inter_400Regular', fontSize: 22 });
    const back = screen.getByLabelText('Back');
    expect(flat(back)).toMatchObject({ width: 40, height: 40, borderRadius: 20 });
    expect(rippleOf(back)).toBeUndefined(); // no grey ripple
    // Ionicons renders the glyph character: it must be Material's arrow, not the iOS chevron.
    const { Ionicons } = require('@expo/vector-icons');
    const char = (name: string) => String.fromCodePoint(Ionicons.glyphMap[name]);
    const text = JSON.stringify(screen.toJSON());
    expect(text).toContain(JSON.stringify(char('arrow-back-outline')).slice(1, -1));
    expect(text).not.toContain(JSON.stringify(char('chevron-back-outline')).slice(1, -1));
  });

  it('navigation bar: icons only, 64dp, with a primaryLight indicator behind the selected icon', async () => {
    const props = {
      state: { index: 1, routes: ['home', 'timeline', 'tools', 'chat', 'profile'].map((name) => ({ key: name, name })) },
      emitter: { emit: () => ({ defaultPrevented: false }) },
      navigateToTab: () => {},
    };
    await renderAndroid(<TabBar {...props} />);
    expect(screen.container.queryAll((n) => flat(n).height === 64 && flat(n).flexDirection === 'row')).toHaveLength(1);
    const pills = screen.container.queryAll((n) => flat(n).width === 64 && flat(n).height === 40);
    expect(pills).toHaveLength(4); // the routes here include Ask, which isn't in the bar
    // Each pill's fill never changes colour or shape (Android redrew colour changes with square corners);
    // only its opacity / width animate: shown on the selected tab, hidden on the others.
    const fills = pills.map((p) => p.children.find((c: any) => typeof c !== 'string' && flat(c).position === 'absolute') as any);
    expect(fills.map((f) => flat(f).backgroundColor)).toEqual(Array(4).fill(LIGHT_COLORS.primaryLight));
    expect(fills.map((f) => flat(f).borderRadius)).toEqual([20, 20, 20, 20]);
    expect(fills.map((f) => flat(f).opacity)).toEqual([0, 1, 0, 0]);
    expect(screen.getByLabelText('Timeline').props.accessibilityState).toMatchObject({ selected: true });
    // No grey ripple on any tab, and every indicator is the same rounded pill (radius = half its height).
    for (const label of ['Home', 'Timeline', 'Tools', 'Profile']) expect(rippleOf(screen.getByLabelText(label))).toBeUndefined();
    // Icons only: the names are for screen readers, not drawn.
    expect(screen.queryByText('Home')).toBeNull();
    expect(screen.queryByLabelText('Ask')).toBeNull();
    expect(pills.map((p) => flat(p).borderRadius)).toEqual([20, 20, 20, 20]);
  });
});

describe('Sheet with the keyboard (Android, edge-to-edge)', () => {
  const { Sheet, TextField } = require('../../components/ui') as typeof import('../../components/ui');

  it('pads for the keyboard, and the sheet and its body can shrink so the fields scroll', async () => {
    await renderAndroid(
      <Sheet visible onClose={() => {}} title="Add visit" footer={<RNText>Save</RNText>}>
        <TextField label="Notes" value="" onChangeText={() => {}} />
      </Sheet>
    );
    // KeyboardAvoidingView is mocked as a host element (see top of file) so its props are visible.
    const [kav] = screen.container.queryAll((n) => n.type === 'MockKeyboardAvoidingView');
    expect(kav.props.behavior).toBe('padding');
    const sheet = screen.container.queryAll((n) => flat(n).borderTopLeftRadius === 28)[0];
    expect(flat(sheet).flexShrink).toBe(1);
    // The scroll body (flexGrow 0) can shrink too.
    expect(screen.container.queryAll((n) => flat(n).flexGrow === 0 && flat(n).flexShrink === 1).length).toBeGreaterThan(0);
    // Field height is untouched.
    expect(screen.container.queryAll((n) => flat(n).minHeight === 48 && flat(n).borderRadius === 12)).toHaveLength(1);
  });
});
