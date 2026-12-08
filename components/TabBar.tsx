import React, { useEffect, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Keyboard, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, SPACE, kit } from '../context/ThemeContext';
import { haptics } from '../lib/haptics';
import { Image } from 'expo-image';
import { Icon, IconName } from './ui/Icon';
import { useOptionalAuth } from '../context/AuthContext';
import { Text } from './ui';

/**
 * Five tabs, icons only, always in this order. Linear-style line icons; the selected
 * tab only changes colour. `label` is what screen readers say. Ask isn't here: it
 * opens from the ✨ button at the top of every tab (components/chat/AskEntry.tsx).
 */
const TABS: Record<string, { label: string; icon: IconName }> = {
  home: { label: 'Home', icon: 'home-outline' },
  timeline: { label: 'Timeline', icon: 'calendar-clear-outline' },
  community: { label: 'Community', icon: 'people-outline' },
  tools: { label: 'Tools', icon: 'grid-outline' },
  profile: { label: 'Profile', icon: 'person-circle-outline' },
};

/** Photo shown on the Profile tab: the icon's size, a ring in the active colour when selected. */
const PHOTO = { size: 24, ring: 2 };

function TabIcon({
  route,
  icon,
  color,
  focused,
  photo,
}: {
  route: string;
  icon: IconName;
  color: string;
  focused: boolean;
  photo: string | null;
}) {
  if (route === 'profile' && photo) {
    return (
      <View
        style={[
          styles.photoRing,
          // Always a border (transparent when not selected), so selecting only changes its colour.
          { borderColor: focused ? color : 'transparent' },
        ]}
      >
        <Image
          source={{ uri: photo }}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
          style={styles.photo}
        />
      </View>
    );
  }
  return <Icon name={icon} size={24} color={color} />;
}

/** Tabs shown full screen (no tab bar); their header has a back button instead. */
export const FULL_SCREEN_TABS = new Set(['chat']);

/** Material 3 navigation bar active indicator (Android): a pill behind the selected icon. */
// 40 tall (not M3's 32): with icons only there's room, and the icon / profile photo gets
// clear space above and below inside the pill.
const INDICATOR = { width: 64, height: 40 };

/**
 * The pill behind the selected tab's icon. It always has its colour and rounded
 * corners; switching tabs only fades it in and stretches it out from the centre
 * (Material 3's indicator motion). Changing a view's background colour instead
 * made Android redraw the pill with square corners when moving between tabs.
 */
function ActiveIndicator({ focused, color }: { focused: boolean; color: string }) {
  const p = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(focused ? 1 : 0, { duration: focused ? 220 : 120, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);
  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scaleX: 0.5 + 0.5 * p.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.indicatorFill, { backgroundColor: color }, style]} />;
}

/**
 * Bottom navigation. Deliberately still: no scale, spring or slide on tap —
 * only the icon fill and colour change, like Instagram. Every slot is a fixed
 * box, so swapping line → filled glyphs can't nudge the layout.
 */
export default function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const k = kit();
  // Fixed bar height (above the home-indicator inset): 52 (iOS / web), Material's 80dp on Android.
  const barHeight = k.tabBar.height;
  const indicator = k.tabBar.indicator;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const auth = useOptionalAuth();
  // Your profile photo stands in for the Profile icon once you have one.
  const photo = auth?.userProfile?.picture ?? auth?.user?.photoURL ?? null;
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  // Six tabs on a 360dp phone leave 60dp each: narrow the Material pill so neighbours never touch.
  const slots = state.routes.filter((r) => TABS[r.name]).length || 1;
  const pillWidth = Math.min(INDICATOR.width, Math.floor(width / slots) - 8);

  // Android: hide the bar while typing so it doesn't sit on top of the keyboard.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  if (keyboardOpen) return null;
  // Ask is a full-screen chat with its own back button: no tab bar there.
  if (FULL_SCREEN_TABS.has(state.routes[state.index]?.name)) return null;

  return (
    <View
      style={[
        styles.bar,
        {
          height: barHeight + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const meta = TABS[route.name];
        if (!meta) return null;
        const focused = state.index === index;
        const color = focused ? colors.primaryDark : colors.textMuted;
        return (
          <Pressable
            key={route.key}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptics.selection();
                navigateToTab(route.key);
              }
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            aria-selected={focused}
            accessibilityLabel={meta.label}
            android_ripple={k.touch === 'ripple' ? { color: colors.ripple, borderless: true, radius: pillWidth / 2 } : undefined}
            style={styles.item}
          >
            {indicator ? (
              <View style={[styles.indicator, { width: pillWidth }]}>
                <ActiveIndicator focused={focused} color={colors.primaryLight} />
                <TabIcon route={route.name} icon={meta.icon} color={color} focused={focused} photo={photo} />
              </View>
            ) : (
              <View style={styles.iconBox}>
                <TabIcon route={route.name} icon={meta.icon} color={color} focused={focused} photo={photo} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconBox: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 2, height: 14, textAlign: 'center' },
  indicator: {
    width: INDICATOR.width,
    height: INDICATOR.height,
    borderRadius: INDICATOR.height / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelM3: { marginTop: SPACE.xs },
  photoRing: {
    width: PHOTO.size + PHOTO.ring * 2 + 2,
    height: PHOTO.size + PHOTO.ring * 2 + 2,
    borderRadius: (PHOTO.size + PHOTO.ring * 2 + 2) / 2,
    borderWidth: PHOTO.ring,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: PHOTO.size, height: PHOTO.size, borderRadius: PHOTO.size / 2 },
  indicatorFill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: INDICATOR.height / 2 },
});
