import React, { useEffect, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, elevation, GUTTER, SPACE, TAB_BAR } from '../context/ThemeContext';
import { haptics } from '../lib/haptics';
import { Icon, IconName } from './ui/Icon';
import { PressableScale } from './ui/PressableScale';
import { useRouter } from 'expo-router';
import type { TabBarMode } from '../constants/tabBar';
import { useTabBarConfig } from '../hooks/useTabBarConfig';
import { AddSheet } from './AddSheet';

/**
 * A floating ink pill with five icons, Home · slot A · slot B · Ask · Tools (QA F-05),
 * and a round plus next to it that adds an entry from anywhere. The two slots are the
 * person's choice (constants/tabBar.ts; Journal and Community by default). Icons only:
 * `label` is what screen readers say. Profile opens from the round button at the top of
 * every tab (components/profile/ProfileButton.tsx).
 *
 * The bar floats over the page, so tab screens leave room under their last item
 * (`useTabBarClearance`, components/ui/Screen.tsx).
 *
 * Every tab route stays registered in the layouts; this bar only draws the 5
 * configured items. Don't hide tabs with `href: null` (Expo Router then bounces an
 * unpinned tab, opened from Tools → Views or a link, to Home).
 */
const FIXED: Record<'home' | 'chat' | 'tools', { label: string; icon: IconName }> = {
  home: { label: 'Home', icon: 'home-outline' },
  chat: { label: 'Ask', icon: 'sparkles-outline' },
  tools: { label: 'Tools', icon: 'grid-outline' },
};

/** One drawn item: a tab route to switch to, or a tool screen to push. */
interface BarItem {
  key: string;
  label: string;
  icon: IconName;
  /** The tab route this item switches to (absent for pushed tools). */
  routeName?: string;
  /** Path to push (pinned tools). */
  push?: string;
}

/** Tabs shown full screen (no bar); their header has a back button instead. */
export const FULL_SCREEN_TABS = new Set(['chat', 'profile']);

/** The rose circle behind the selected icon. */
const ACTIVE = 48;

/**
 * It always has its colour and round shape; switching tabs only fades it in and grows it
 * from the centre. (Changing a view's background colour instead made Android redraw it
 * with square corners.)
 */
function ActiveCircle({ focused, color }: { focused: boolean; color: string }) {
  const p = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(focused ? 1 : 0, { duration: focused ? 220 : 120, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);
  const style = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ scale: 0.6 + 0.4 * p.value }] }));
  return <Animated.View pointerEvents="none" style={[styles.active, { backgroundColor: color }, style]} />;
}

export default function TabBar({
  state,
  emitter,
  navigateToTab,
  mode = 'pregnancy',
}: BottomTabBarProps & { mode?: TabBarMode }) {
  const router = useRouter();
  const { slots: slotItems } = useTabBarConfig(mode);
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // The sheet and its forms are only built once someone taps the plus.
  const [addUsed, setAddUsed] = useState(false);
  const items: BarItem[] = [
    { key: 'home', ...FIXED.home, routeName: 'home' },
    ...slotItems.map((i) =>
      i.kind === 'tab'
        ? { key: i.id, label: i.title, icon: i.icon, routeName: i.route }
        : { key: i.id, label: i.title, icon: i.icon, push: i.route }
    ),
    { key: 'chat', ...FIXED.chat, routeName: 'chat' },
    { key: 'tools', ...FIXED.tools, routeName: 'tools' },
  ];
  const current = state.routes[state.index]?.name;
  // An unpinned Journal / Community (opened from Tools → Views or a link) lights up
  // Tools, where it's listed. Pushed tools cover the bar, so they never need a state.
  const pinnedTabs = new Set(items.map((i) => i.routeName));
  const selectedRoute = current && !pinnedTabs.has(current) && (current === 'timeline' || current === 'community') ? 'tools' : current;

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

  // Ask and Profile are full screen with their own back button: no bar there.
  const hidden = keyboardOpen || FULL_SCREEN_TABS.has(current);
  const surface = {
    backgroundColor: colors.tabBar,
    borderWidth: isDark ? 1 : 0,
    borderColor: colors.border,
    ...elevation(isDark, 2),
  };

  return (
    <>
      {hidden ? null : (
        <View style={[styles.wrap, { bottom: insets.bottom + TAB_BAR.bottom }]} pointerEvents="box-none">
          <View style={[styles.bar, surface]}>
            {items.map((item) => {
              const route = item.routeName ? state.routes.find((r) => r.name === item.routeName) : undefined;
              // A tab item whose route isn't registered (shouldn't happen) isn't drawn.
              if (item.routeName && !route) return null;
              const focused = !!item.routeName && item.routeName === selectedRoute;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    if (item.push) {
                      // A pinned tool: push it exactly as Tools does; Back returns here.
                      haptics.selection();
                      router.push(item.push as any);
                      return;
                    }
                    const event = emitter.emit({ type: 'tabPress', target: route!.key, canPreventDefault: true });
                    // Tools lit up for an unpinned Journal / Community still switches to Tools.
                    if (current !== item.routeName && !event.defaultPrevented) {
                      haptics.selection();
                      navigateToTab(route!.key);
                    }
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  aria-selected={focused}
                  accessibilityLabel={item.label}
                  style={styles.item}
                >
                  <ActiveCircle focused={focused} color={colors.primary} />
                  <View style={styles.icon}>
                    <Icon name={item.icon} size={24} color={focused ? colors.onRose : colors.tabBarIcon} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <PressableScale
            onPress={() => {
              setAddUsed(true);
              setAddOpen(true);
            }}
            scaleTo={0.92}
            accessibilityLabel="Add to your journal"
            style={[styles.plus, surface]}
          >
            <Icon name="add" size={28} color={colors.tabBarIcon} />
          </PressableScale>
        </View>
      )}
      {addUsed ? <AddSheet mode={mode} visible={addOpen} onClose={() => setAddOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: GUTTER, right: GUTTER, flexDirection: 'row', alignItems: 'center', gap: SPACE.sm + 2 },
  bar: {
    flex: 1,
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    paddingHorizontal: SPACE.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: { flex: 1, height: TAB_BAR.height, alignItems: 'center', justifyContent: 'center' },
  // Above the circle on web too, where positioned views paint over plain ones.
  icon: { zIndex: 1 },
  active: {
    position: 'absolute',
    top: (TAB_BAR.height - ACTIVE) / 2,
    left: '50%',
    marginLeft: -ACTIVE / 2,
    width: ACTIVE,
    height: ACTIVE,
    borderRadius: ACTIVE / 2,
  },
  plus: {
    width: TAB_BAR.height,
    height: TAB_BAR.height,
    borderRadius: TAB_BAR.height / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
