import type { AccessibilityState } from 'react-native';

/**
 * The same state as ARIA props (QA F-14). react-native-web 0.21 ignores
 * `accessibilityState`, so on web a selected tab or chip didn't say so. React
 * Native reads `aria-*` on iOS and Android too, so passing both is harmless there.
 */
export function ariaFromState(state: AccessibilityState | undefined) {
  if (!state) return {};
  const aria: Record<string, boolean | 'mixed'> = {};
  if (state.selected !== undefined) aria['aria-selected'] = state.selected;
  if (state.checked !== undefined) aria['aria-checked'] = state.checked;
  if (state.disabled !== undefined) aria['aria-disabled'] = state.disabled;
  if (state.busy !== undefined) aria['aria-busy'] = state.busy;
  if (state.expanded !== undefined) aria['aria-expanded'] = state.expanded;
  return aria;
}
