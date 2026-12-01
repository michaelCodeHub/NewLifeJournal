import { Platform } from 'react-native';
import { keyboardAvoidBehavior } from '../../hooks/useKeyboard';

/** Inputs must stay above the keyboard: Android is edge-to-edge, so it pads like iOS. */
it.each([
  ['ios', 'padding'],
  ['android', 'padding'],
  ['web', undefined],
] as const)('%s → %s', (os, behavior) => {
  const r = jest.replaceProperty(Platform, 'OS', os);
  expect(keyboardAvoidBehavior()).toBe(behavior);
  r.restore();
});
