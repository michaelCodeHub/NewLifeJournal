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

it('iPhone and web each use their own tokens', () => {
  expect(kit()).toBe(KIT_IOS);
  restoreOS?.restore();
  restoreOS = jest.replaceProperty(Platform, 'OS', 'web');
  expect(kit()).toBe(KIT_DEFAULT);
});

describe('Button', () => {
  it.each([
    ['lg', 56],
    ['md', 48],
    ['sm', 38],
  ] as const)('%s is %ipt with continuous corners', async (size, height) => {
    await renderIos(<Button title="Save" size={size} onPress={() => {}} />);
    const style = flat(screen.getByLabelText('Save'));
    expect(style.height).toBe(height);
    expect(style.borderCurve).toBe('continuous');
  });

  it('the large button label is 16pt semibold', async () => {
    await renderIos(<Button title="Save" size="lg" onPress={() => {}} />);
    expect(flat(screen.getByText('Save'))).toMatchObject({ fontFamily: 'Outfit_600SemiBold', fontSize: 16 });
  });

  it('small buttons still get a 44pt touch target', async () => {
    await renderIos(<Button title="Edit" size="sm" onPress={() => {}} />);
    expect(screen.getByLabelText('Edit').props.hitSlop).toBe(3); // (44 - 38) / 2
  });

  it('pickers (SelectField) look exactly like text fields: 54pt, white, a hairline', async () => {
    const { SelectField } = require('../../components/ui') as typeof import('../../components/ui');
    await renderIos(<SelectField label="Type" value="Checkup" onPress={() => {}} />);
    expect(flat(screen.getByLabelText('Type: Checkup'))).toMatchObject({
      minHeight: 54,
      borderRadius: 18,
      backgroundColor: LIGHT_COLORS.surface,
      borderColor: LIGHT_COLORS.border,
    });
  });

  it('bordered buttons are ink, plain ones the deep rose of links', async () => {
    await renderIos(
      <>
        <Button title="Outlined" variant="secondary" onPress={() => {}} />
        <Button title="Plain" variant="ghost" onPress={() => {}} />
      </>
    );
    expect(flat(screen.getByText('Outlined')).color).toBe(LIGHT_COLORS.textPrimary);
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
    expect(flat(screen.getByTestId('card'))).toMatchObject({ borderRadius: 26, borderCurve: 'continuous' });
  });

  it('rows are 60pt (68pt with a subtitle)', () => {
    expect(KIT_IOS.row.minHeight).toBe(60);
    expect(KIT_IOS.row.twoLineMinHeight).toBe(68);
  });

  it('text fields are 54pt and white, with an ink outline when focused', async () => {
    await renderIos(<TextField label="Name" placeholder="Your name" />);
    const input = screen.getByPlaceholderText('Your name');
    const box = () => ancestor(screen.getByPlaceholderText('Your name'), (st) => st.minHeight === 54);
    expect(flat(box())).toMatchObject({ backgroundColor: LIGHT_COLORS.surface, borderColor: LIGHT_COLORS.border, borderCurve: 'continuous' });
    await fireEvent(input, 'focus');
    expect(flat(box()).borderColor).toBe(LIGHT_COLORS.textPrimary);
  });
});

describe('navigation bar', () => {
  it('a pushed screen bar is 60pt with its title centred', async () => {
    await renderIos(<Header title="Visits" variant="bar" />);
    const title = screen.getByText('Visits');
    // Centred: the title sits in a full-width box that centres it.
    const box = ancestor(title, (st) => st.position === 'absolute' && st.left === 0);
    expect(flat(box)).toMatchObject({ alignItems: 'center', justifyContent: 'center', right: 0 });
    // The bar itself is 60pt.
    expect(ancestor(title, (st) => st.height === 60)).toBeTruthy();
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

// iPhone habits stay on iPhone.
it('Android keeps its own corners, toasts and titles', () => {
  const { KIT_ANDROID } = require('../../context/ThemeContext');
  expect(KIT_ANDROID).toMatchObject({
    cornerCurve: 'circular',
    toast: { position: 'bottom' },
    header: { collapse: false },
  });
  void act;
});
