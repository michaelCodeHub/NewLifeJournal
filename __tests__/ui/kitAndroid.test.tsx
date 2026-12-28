import React from 'react';
import { Platform, processColor, StyleSheet, Text as RNText } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { DARK_COLORS, LIGHT_COLORS, ThemeProvider } from '../../context/ThemeContext';
import { PressableScale } from '../../components/ui';

/**
 * The kit on Android (the Zamevi look with Android's habits). Platform.OS is switched for each test;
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

describe('Button', () => {
  const { Button } = require('../../components/ui') as typeof import('../../components/ui');

  it.each([
    ['lg', 56],
    ['md', 48],
    ['sm', 38],
  ] as const)('%s: %idp, fully rounded, semibold Outfit', async (size, height) => {
    await renderAndroid(<Button title="Save" size={size} onPress={() => {}} />);
    const node = screen.getByLabelText('Save');
    const style = flat(node);
    expect(style.height).toBe(height);
    expect(style.borderRadius).toBeGreaterThanOrEqual(height / 2);
    expect(flat(screen.getByText('Save'))).toMatchObject({ fontFamily: 'Outfit_600SemiBold', fontSize: size === 'lg' ? 16 : 15 });
  });

  it('button icons are 18dp', async () => {
    await renderAndroid(<Button title="Add" icon="add" onPress={() => {}} />);
    const icons = screen.container.queryAll((n) => String(n.type).startsWith('RNSVGSvgView'));
    expect(icons.map((i) => Number(i.props.bbWidth))).toEqual([18]);
  });

  it('small buttons reach the 48dp touch target through hit slop', async () => {
    await renderAndroid(<Button title="Small" size="sm" onPress={() => {}} />);
    expect(screen.getByLabelText('Small').props.hitSlop).toBe(5);
  });

  it('filled = ink with white text, no ripple', async () => {
    await renderAndroid(<Button title="Filled" onPress={() => {}} />);
    const node = screen.getByLabelText('Filled');
    expect(flat(node).backgroundColor).toBe(LIGHT_COLORS.action);
    expect(flat(screen.getByText('Filled')).color).toBe(LIGHT_COLORS.onAction);
    expect(rippleOf(node)).toBeUndefined(); // no grey ripple
  });

  it('outlined (secondary) buttons are ink, text (ghost) ones the deep rose of links', async () => {
    await renderAndroid(
      <>
        <Button title="Outlined" variant="secondary" onPress={() => {}} />
        <Button title="Text" variant="ghost" onPress={() => {}} />
      </>
    );
    expect(flat(screen.getByText('Outlined')).color).toBe(LIGHT_COLORS.textPrimary);
    expect(flat(screen.getByLabelText('Outlined')).borderColor).toBe(LIGHT_COLORS.border);
    expect(flat(screen.getByText('Text')).color).toBe(LIGHT_COLORS.primaryDark);
    expect(rippleOf(screen.getByLabelText('Text'))).toBeUndefined();
  });
});

describe('Fields', () => {
  const { TextField, SelectField } = require('../../components/ui') as typeof import('../../components/ui');

  it('54dp, 18dp corners, an outline that turns 2dp ink on focus without moving the text', async () => {
    await renderAndroid(<TextField label="Name" placeholder="Your name" value="" onChangeText={() => {}} />);
    const input = screen.getByPlaceholderText('Your name');
    const wrap = screen.container.queryAll((n) => flat(n).minHeight === 54 && flat(n).borderRadius === 18);
    expect(wrap.length).toBeGreaterThan(0);
    const before = flat(wrap[0]);
    expect(before.borderColor).toBe(LIGHT_COLORS.border);
    expect(before.borderWidth).toBeLessThan(2);
    await fireEvent(input, 'focus');
    const after = flat(screen.container.queryAll((n) => flat(n).minHeight === 54 && flat(n).borderRadius === 18)[0]);
    expect(after).toMatchObject({ borderWidth: 2, borderColor: LIGHT_COLORS.textPrimary });
    expect(after.borderWidth + after.paddingHorizontal).toBe(before.borderWidth + before.paddingHorizontal);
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
    expect(flat(screen.getByLabelText('Type: Checkup'))).toMatchObject({ minHeight: 54, borderRadius: 18 });
  });
});

describe('Card, ListRow, EmptyState', () => {
  const { Card, ListRow, EmptyState } = require('../../components/ui') as typeof import('../../components/ui');

  it('cards: 26dp corners, white with a soft lift; raised is lifted further', async () => {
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
    expect(flat(screen.getByLabelText('plain'))).toMatchObject({ borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, backgroundColor: LIGHT_COLORS.card, borderColor: LIGHT_COLORS.border });
    expect(flat(screen.getByLabelText('raised'))).toMatchObject({ borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, borderColor: LIGHT_COLORS.border });
  });

  it('list rows: 60dp one-line, 68dp two-line', async () => {
    await renderAndroid(
      <>
        <ListRow title="One line" onPress={() => {}} />
        <ListRow title="Two lines" subtitle="Subtitle" onPress={() => {}} />
      </>
    );
    // The row bodies (they carry the right padding), in render order.
    const heights = screen.container.queryAll((n) => flat(n).minHeight !== undefined && flat(n).paddingRight === 16).map((n) => flat(n).minHeight);
    expect(heights).toEqual([60, 68]);
  });

  it('empty state: icon in a 64dp soft rose tile', async () => {
    await renderAndroid(<EmptyState icon="calendar-outline" title="Nothing yet" />);
    const circle = screen.container.queryAll((n) => flat(n).width === 64 && flat(n).height === 64 && !!flat(n).backgroundColor);
    expect(circle).toHaveLength(1);
    expect(flat(circle[0]).backgroundColor).toBe(LIGHT_COLORS.primaryLight);
  });
});

describe('Chip and Pill', () => {
  const { Chip, Pill } = require('../../components/ui') as typeof import('../../components/ui');

  it('chips: 44dp pills; selected = ink', async () => {
    await renderAndroid(
      <>
        <Chip label="Off" onPress={() => {}} />
        <Chip label="On" selected onPress={() => {}} />
      </>
    );
    const chips = screen.container.queryAll((n) => flat(n).height === 44 && flat(n).borderRadius === 999);
    expect(chips).toHaveLength(2);
    expect(flat(chips[0])).toMatchObject({ backgroundColor: LIGHT_COLORS.surface, borderColor: LIGHT_COLORS.border });
    expect(flat(chips[1])).toMatchObject({ backgroundColor: LIGHT_COLORS.action, borderColor: LIGHT_COLORS.action });
  });

  it('status pills are fully rounded', async () => {
    await renderAndroid(<Pill label="Done" tone="green" />);
    const pill = screen.container.queryAll((n) => flat(n).backgroundColor === LIGHT_COLORS.greenTint);
    expect(flat(pill[0]).borderRadius).toBe(999);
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
      expect(flat(toast)).toMatchObject({ borderRadius: 999, minHeight: 44, backgroundColor: LIGHT_COLORS.surface, borderColor: LIGHT_COLORS.border });
      expect(flat(screen.getByText('Saved'))).toMatchObject({ color: LIGHT_COLORS.textPrimary, fontSize: 15 });
      await act(async () => jest.runOnlyPendingTimers());
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Sheet', () => {
  const { Sheet } = require('../../components/ui') as typeof import('../../components/ui');

  it('36dp top corners', async () => {
    await renderAndroid(
      <Sheet visible onClose={() => {}} title="Sheet">
        <RNText>Body</RNText>
      </Sheet>
    );
    const sheet = screen.container.queryAll((n) => flat(n).borderTopLeftRadius !== undefined);
    expect(flat(sheet[0])).toMatchObject({ borderTopLeftRadius: 36, borderTopRightRadius: 36 });
  });
});

describe('Header and tab bar', () => {
  const { Header, HeaderAction } = require('../../components/ui') as typeof import('../../components/ui');
  const TabBar = require('../../components/TabBar').default as React.ComponentType<any>;

  it('top bar: 60dp, a centred Outfit title, arrow back, 44dp buttons, no ripple', async () => {
    await renderAndroid(<Header title="Visits" variant="bar" right={<HeaderAction name="add" onPress={() => {}} accessibilityLabel="Add" />} />);
    expect(screen.container.queryAll((n) => flat(n).height === 60 && flat(n).flexDirection === 'row')).toHaveLength(1);
    expect(flat(screen.getByText('Visits'))).toMatchObject({ fontFamily: 'Outfit_600SemiBold', fontSize: 20 });
    const back = screen.getByLabelText('Back');
    expect(flat(back)).toMatchObject({ width: 44, height: 44 });
    expect(rippleOf(back)).toBeUndefined(); // no grey ripple
  });

  it('bottom bar: icons only, 64dp, with a rose circle behind the selected icon', async () => {
    const props = {
      state: { index: 1, routes: ['home', 'timeline', 'community', 'chat', 'tools', 'profile'].map((name) => ({ key: name, name })) },
      emitter: { emit: () => ({ defaultPrevented: false }) },
      navigateToTab: () => {},
    };
    await renderAndroid(<TabBar {...props} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(5);
    // Each circle never changes colour or shape (Android redrew colour changes with square corners);
    // only its opacity / size animate: shown on the selected tab, hidden on the others.
    const circles = tabs.map((t) => t.children.find((c: any) => typeof c !== 'string' && flat(c).position === 'absolute') as any);
    expect(circles.map((c) => flat(c).backgroundColor)).toEqual(Array(5).fill(LIGHT_COLORS.primary));
    for (const c of circles) expect(flat(c)).toMatchObject({ width: 48, height: 48, borderRadius: 24 });
    expect(circles.map((c) => flat(c).opacity)).toEqual([0, 1, 0, 0, 0]);
    expect(screen.getByLabelText('Journal')).toBeSelected();
    for (const tab of tabs) {
      expect(flat(tab).height).toBe(64);
      expect(rippleOf(tab)).toBeUndefined(); // no grey ripple
    }
    // Icons only: the names are for screen readers, not drawn.
    expect(screen.queryByText('Home')).toBeNull();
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
    const sheet = screen.container.queryAll((n) => flat(n).borderTopLeftRadius === 36)[0];
    expect(flat(sheet).flexShrink).toBe(1);
    // The scroll body (flexGrow 0) can shrink too.
    expect(screen.container.queryAll((n) => flat(n).flexGrow === 0 && flat(n).flexShrink === 1).length).toBeGreaterThan(0);
    // Field height is untouched.
    expect(screen.container.queryAll((n) => flat(n).minHeight === 54 && flat(n).borderRadius === 18)).toHaveLength(1);
  });
});
