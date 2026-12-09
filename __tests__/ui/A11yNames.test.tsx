import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import { ThemeProvider } from '../../context/ThemeContext';
import { Chip } from '../../components/ui';
import { ProfileHeader } from '../../components/profile/ProfileParts';
const { ariaFromState } = jest.requireActual('../../lib/a11y') as typeof import('../../lib/a11y');
import type { SegmentedControlProps } from '../../components/ui/SegmentedControl.types';

/**
 * QA F-14 (web spot check): segmented tabs, chips and the gender buttons had no
 * accessible name, tabs didn't expose a selected state (react-native-web ignores
 * accessibilityState), and ProfileHeader nested a button inside a pressable.
 */

type Seg = <T extends string>(props: SegmentedControlProps<T>) => React.ReactElement;
const { SegmentedControl: WebSeg } = require('../../components/ui/SegmentedControl.tsx') as { SegmentedControl: Seg };
const { SegmentedControl: IOSSeg } = require('../../components/ui/SegmentedControl.ios.tsx') as { SegmentedControl: Seg };

jest.mock('../../lib/haptics', () => ({ haptics: { selection: jest.fn(), light: jest.fn(), medium: jest.fn() } }));
jest.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1', email: 'a@b.test' }, userProfile: { name: 'Sam' } }),
}));
jest.mock('../../context/SubscriptionContext', () => ({ useSubscription: () => ({ isPremium: true }) }));

const wrap = (el: React.ReactElement) => render(<ThemeProvider>{el}</ThemeProvider>);
/**
 * The aria props PressableScale passed for a control with this name. On native,
 * Pressable folds aria-* into the host view's accessibilityState, so they're
 * read from the spy; on web, react-native-web writes them to the DOM.
 */
const mockAriaSpy = jest.fn();
jest.mock('../../lib/a11y', () => {
  const actual = jest.requireActual('../../lib/a11y');
  return {
    ariaFromState: (state: object) => {
      const out = actual.ariaFromState(state);
      mockAriaSpy(state, out);
      return out;
    },
  };
});
const ariaSelectedOf = (selected: boolean) =>
  mockAriaSpy.mock.calls.some(([, out]) => out['aria-selected'] === selected);
beforeEach(() => mockAriaSpy.mockClear());
const OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'visits', label: 'Visits' },
] as const;

describe('ariaFromState', () => {
  it('mirrors each state as an aria prop and skips unset ones', () => {
    expect(ariaFromState({ selected: true, disabled: false })).toEqual({ 'aria-selected': true, 'aria-disabled': false });
    expect(ariaFromState({ checked: 'mixed', busy: true, expanded: false })).toEqual({
      'aria-checked': 'mixed',
      'aria-busy': true,
      'aria-expanded': false,
    });
    expect(ariaFromState(undefined)).toEqual({});
  });
});

describe('SegmentedControl (web)', () => {
  it('names the group and every tab, and marks the selected tab with aria-selected', async () => {
    await wrap(<WebSeg value="visits" onChange={jest.fn()} options={[...OPTIONS]} accessibilityLabel="Show entries" />);
    expect(screen.getByLabelText('Show entries').props.accessibilityRole).toBe('tablist');
    const all = screen.getByRole('tab', { name: 'All' });
    const visits = screen.getByRole('tab', { name: 'Visits' });
    expect(visits).toBeSelected();
    expect(all).not.toBeSelected();
    expect(ariaSelectedOf(true)).toBe(true);
    expect(ariaSelectedOf(false)).toBe(true);
  });
});

describe('SegmentedControl (iOS)', () => {
  it('passes the group label to the Picker for VoiceOver', async () => {
    await wrap(<IOSSeg value="all" onChange={jest.fn()} options={[...OPTIONS]} accessibilityLabel="Appearance" />);
    const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.Picker');
    expect(picker.props.label).toBe('Appearance');
  });

  it('keeps an empty label when none is given', async () => {
    await wrap(<IOSSeg value="all" onChange={jest.fn()} options={[...OPTIONS]} />);
    const [picker] = screen.container.queryAll((n) => n.type === 'ExpoUI.Picker');
    expect(picker.props.label).toBe('');
  });
});

describe('Chip', () => {
  it('has its label as the accessible name and exposes the selected state as aria', async () => {
    await wrap(
      <>
        <Chip label="Girl" selected onPress={jest.fn()} />
        <Chip label="Boy" onPress={jest.fn()} />
      </>
    );
    const girl = screen.getByRole('button', { name: 'Girl' });
    expect(girl.props.accessibilityLabel).toBe('Girl');
    expect(girl).toBeSelected();
    expect(ariaSelectedOf(true)).toBe(true);
    expect(ariaSelectedOf(false)).toBe(true);
  });
});

describe('ProfileHeader', () => {
  it('has no button inside another button, and both open Edit profile', async () => {
    const push = jest.fn();
    (useRouter as jest.Mock).mockReturnValue({ push, replace: jest.fn(), back: jest.fn() });
    await wrap(<ProfileHeader displayName="Sam" />);

    const buttons = screen.getAllByRole('button');
    for (const b of buttons) {
      let parent = b.parent;
      while (parent) {
        expect(buttons).not.toContain(parent);
        parent = parent.parent;
      }
    }

    await fireEvent.press(screen.getByLabelText('Sam. Edit profile'));
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith('/(pregnancy)/editprofile');
  });
});
