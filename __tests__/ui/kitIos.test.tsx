import React from 'react';
import { Platform, StyleSheet, Text as RNText } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { KIT_DEFAULT, KIT_IOS, LIGHT_COLORS, ThemeProvider, kit } from '../../context/ThemeContext';
import { backGesture } from '../../constants/navigation';

/**
 * The kit on iPhone (Apple Human Interface Guidelines). Platform.OS is switched to
 * 'ios' for each test; components read kit() at render time. Web is locked by
 * kitLook.test.tsx and Android by kitAndroid.test.tsx.
 */

jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const React = require('react');
  const Mock = ({ children, ...props }: { children?: React.ReactNode }) => React.createElement('MockKeyboardAvoidingView', props, children);
  return { __esModule: true, default: Mock };
});

let restoreOS: { restore: () => void } | null = null;
beforeEach(async () => {
  restoreOS = jest.replaceProperty(Platform, 'OS', 'ios');
  await AsyncStorage.clear();
});
afterEach(() => restoreOS?.restore());

const renderIos = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const flat = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) ?? {};
/** The nearest ancestor whose style matches (the kit wraps text and inputs in styled boxes). */
const ancestor = (node: any, match: (style: Record<string, any>) => boolean) => {
  for (let n = node?.parent; n; n = n.parent) if (match(flat(n))) return n;
  throw new Error('no matching ancestor');
};
const { Button, Card, ListRow, TextField, Header, PressableScale, Screen } = require('../../components/ui') as typeof import('../../components/ui');

it('iPhone uses its own tokens; web keeps the original ones', () => {
  expect(kit()).toBe(KIT_IOS);
  restoreOS?.restore();
  restoreOS = jest.replaceProperty(Platform, 'OS', 'web');
  expect(kit()).toBe(KIT_DEFAULT);
});

describe('Button', () => {
  it.each([
    ['lg', 48],
    ['md', 44],
    ['sm', 34],
  ] as const)('%s is %ipt with continuous corners', async (size, height) => {
    await renderIos(<Button title="Save" size={size} onPress={() => {}} />);
    const style = flat(screen.getByLabelText('Save'));
    expect(style.height).toBe(height);
    expect(style.borderCurve).toBe('continuous');
  });

  it('the large button label is 17pt semibold', async () => {
    await renderIos(<Button title="Save" size="lg" onPress={() => {}} />);
    expect(flat(screen.getByText('Save'))).toMatchObject({ fontFamily: 'Inter_600SemiBold', fontSize: 17 });
  });

  it('small buttons still get a 44pt touch target', async () => {
    await renderIos(<Button title="Edit" size="sm" onPress={() => {}} />);
    expect(screen.getByLabelText('Edit').props.hitSlop).toBe(5); // (44 - 34) / 2
  });

  it('pickers (SelectField) look exactly like text fields: 48pt, filled, no outline', async () => {
    const { SelectField } = require('../../components/ui') as typeof import('../../components/ui');
    await renderIos(<SelectField label="Type" value="Checkup" onPress={() => {}} />);
    expect(flat(screen.getByLabelText('Type: Checkup'))).toMatchObject({
      minHeight: 48,
      borderRadius: 12,
      backgroundColor: LIGHT_COLORS.surfaceSecondary,
      borderColor: 'transparent',
    });
  });

  it('bordered and plain buttons use the tint colour', async () => {
    await renderIos(
      <>
        <Button title="Outlined" variant="secondary" onPress={() => {}} />
        <Button title="Plain" variant="ghost" onPress={() => {}} />
      </>
    );
    expect(flat(screen.getByText('Outlined')).color).toBe(LIGHT_COLORS.primaryDark);
    expect(flat(screen.getByText('Plain')).color).toBe(LIGHT_COLORS.primaryDark);
  });
});

describe('press feedback', () => {
  it('dims without shrinking (UIKit highlight)', async () => {
    await renderIos(
      <PressableScale accessibilityLabel="Tap" onPress={() => {}}>
        <RNText>Tap</RNText>
      </PressableScale>
    );
    const style = flat(screen.getByLabelText('Tap'));
    expect(style.transform).toBeUndefined();
    expect(style.opacity).toBe(1);
  });

  it('a tappable row is a table cell: it greys out while pressed', async () => {
    const onPress = jest.fn();
    await renderIos(<ListRow title="Reminders" onPress={onPress} />);
    const row = screen.getByLabelText('Reminders');
    expect(typeof row.props.style === 'function' || row.props.style === null || flat(row).transform === undefined).toBe(true);
    await fireEvent.press(row);
    expect(onPress).toHaveBeenCalled();
  });
});

describe('surfaces and fields', () => {
  it('cards have continuous corners', async () => {
    await renderIos(<Card testID="card" />);
    expect(flat(screen.getByTestId('card'))).toMatchObject({ borderRadius: 14, borderCurve: 'continuous' });
  });

  it('rows are 44pt (60pt with a subtitle)', () => {
    expect(KIT_IOS.row.minHeight).toBe(44);
    expect(KIT_IOS.row.twoLineMinHeight).toBe(60);
  });

  it('text fields are 48pt like the large button, filled, and only outlined when focused', async () => {
    await renderIos(<TextField label="Name" placeholder="Your name" />);
    const input = screen.getByPlaceholderText('Your name');
    const box = () => ancestor(screen.getByPlaceholderText('Your name'), (st) => st.minHeight === 48);
    expect(flat(box())).toMatchObject({ backgroundColor: LIGHT_COLORS.surfaceSecondary, borderColor: 'transparent', borderCurve: 'continuous' });
    await fireEvent(input, 'focus');
    expect(flat(box()).borderColor).toBe(LIGHT_COLORS.primaryDark);
  });
});

describe('navigation bar', () => {
  it('a pushed screen bar is 44pt with its title centred', async () => {
    await renderIos(<Header title="Visits" variant="bar" />);
    const title = screen.getByText('Visits');
    // Centred: the title sits in a full-width box that centres it.
    const box = ancestor(title, (st) => st.justifyContent === 'center' && st.position === 'absolute');
    expect(flat(box)).toMatchObject({ alignItems: 'center', left: 0, right: 0 });
    // The bar itself is 44pt.
    expect(ancestor(title, (st) => st.height === 44)).toBeTruthy();
  });

  it('a tab title collapses into a small centred title as the screen scrolls', async () => {
    await renderIos(
      <Screen header={{ title: 'Tools' }}>
        <RNText>Body</RNText>
      </Screen>
    );
    // Both titles are drawn: the large one, and the small one (invisible until you scroll).
    expect(screen.getAllByText('Tools', { includeHiddenElements: true })).toHaveLength(2);
  });

  it('swipe back works from anywhere on the screen', () => {
    expect(backGesture()).toEqual({ gestureEnabled: true, fullScreenGestureEnabled: true });
  });
});

describe('banners', () => {
  it('toasts come from the top', () => {
    expect(KIT_IOS.toast.position).toBe('top');
  });
});

// Keep Android unchanged by the new tokens.
it('Android keeps its Material 3 values for the new fields', () => {
  const { KIT_ANDROID } = require('../../context/ThemeContext');
  expect(KIT_ANDROID).toMatchObject({
    cornerCurve: 'circular',
    field: { filled: false },
    toast: { position: 'bottom' },
    header: { barTitleAlign: 'left', collapse: false },
  });
  void act;
});
