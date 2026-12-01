import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/**
 * How screens with text input stay clear of the keyboard.
 *
 * Android runs edge-to-edge (Expo SDK 58), so the window no longer shrinks when
 * the keyboard opens: like iOS, it needs KeyboardAvoidingView's `padding`, or the
 * input ends up under the keyboard. Web has no on-screen keyboard to avoid.
 */
export const keyboardAvoidBehavior = (): 'padding' | undefined =>
  Platform.OS === 'ios' || Platform.OS === 'android' ? 'padding' : undefined;

/** True while the on-screen keyboard is up (iOS uses the "will" events so layout moves with it). */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const a = Keyboard.addListener(show, () => setVisible(true));
    const b = Keyboard.addListener(hide, () => setVisible(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return visible;
}
