import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, IconName } from './Icon';
import Animated, { FadeInDown, FadeOutDown, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, SPACE, TAB_BAR, elevation, kit, cornerCurveStyle } from '../../context/ThemeContext';
import { Text } from './Text';
import { haptics } from '../../lib/haptics';

type ToastKind = 'success' | 'error' | 'info';
interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastContext = createContext<{ show: (message: string, kind?: ToastKind) => void } | null>(null);

const ICON: Record<ToastKind, IconName> = {
  success: 'checkmark-circle',
  error: 'alert-circle',
  info: 'information-circle',
};

/** Mount once near the root. Screens call `useToast().show('Visit saved')`. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, kind: ToastKind = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    if (kind === 'success') haptics.success();
    else if (kind === 'error') haptics.error();
    timer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const value = useMemo(() => ({ show }), [show]);
  const tint = toast?.kind === 'error' ? colors.red : toast?.kind === 'success' ? colors.green : colors.primaryDark;
  // iOS shows banners from the top (below the status bar / Dynamic Island); elsewhere above the tab bar.
  const top = kit().toast.position === 'top';

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.host,
          top ? { justifyContent: 'flex-start', paddingTop: insets.top + 8 } : { paddingBottom: insets.bottom + TAB_BAR.height + TAB_BAR.bottom + SPACE.lg },
        ]}
      >
        {toast ? (
          <Animated.View
            key={toast.id}
            // FadeInDown drops in from above, which suits both a top banner and the toast.
            entering={FadeInDown.springify().damping(18)}
            exiting={top ? FadeOutUp.duration(160) : FadeOutDown.duration(160)}
            style={[
              styles.toast,
              {
                // A small, light pill: the surface colour with a hairline, lifted by a soft shadow.
                backgroundColor: isDark ? colors.surfaceSecondary : colors.surface,
                borderColor: colors.border,
                borderRadius: kit().toast.radius,
                ...cornerCurveStyle(),
              },
              kit().toast.minHeight ? { minHeight: kit().toast.minHeight } : null,
              elevation(isDark, 2),
            ]}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            <Icon name={ICON[toast.kind]} size={20} color={tint} />
            <Text variant="calloutMedium" color="textPrimary" numberOfLines={2} style={styles.message}>
              {toast.message}
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  // Outside a provider (tests), fall back to a no-op so screens never crash.
  return ctx ?? { show: () => {} };
}

export const Toast = ToastProvider;

const styles = StyleSheet.create({
  host: { justifyContent: 'flex-end', alignItems: 'center' },
  // Compact: fits its text, never wider than the screen allows.
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xl,
    paddingVertical: SPACE.sm + 1,
    borderWidth: StyleSheet.hairlineWidth * 2,
    maxWidth: 360,
    marginHorizontal: SPACE.xl,
  },
  message: { flexShrink: 1 },
});
