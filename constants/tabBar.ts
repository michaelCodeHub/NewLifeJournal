/**
 * Configurable bottom bar (QA F-05, docs/specs/F-05_CONFIGURABLE_TAB_BAR.md).
 *
 * The bar is always 5 items: Home · slot A · slot B · Tools · Profile. The
 * person picks what goes in the two slots, per mode. Stored on users/{uid} as
 * `tabBar: { pregnancy: [a, b], baby: [a, b] }` (string ids); firestore.rules
 * `validTabBar` allows exactly the ids below. Keep the two in step:
 * __tests__/unit/tabBarConfig.test.ts checks they match.
 *
 * Every tab route stays registered in the tab layouts; components/TabBar.tsx
 * only draws the 5 configured items. Don't hide tabs with `href: null`: Expo
 * Router then bounces an unpinned tab opened from Tools or a link to Home.
 */
import type { IconName } from '../components/ui/Icon';
import { FEATURE_BY_NAME } from '../lib/featurePriority';

export type TabBarMode = 'pregnancy' | 'baby';

/**
 * Customising is Plus-only (user decision, 2026-12-07; spec §8 / "Decided").
 * While not Plus the bar is the default and the saved choice is kept, not
 * cleared, so it comes back on resubscribe. Enforced in the app only: the rules
 * check the shape, not the subscription. Set to false to make it free.
 */
export const TAB_BAR_CUSTOMISE_REQUIRES_PLUS = true;

/** Something that can sit in a slot. */
export interface SlotItem {
  id: string;
  /** VoiceOver label and the title in the picker: the same as its Tools row. */
  title: string;
  icon: IconName;
  /**
   * `tab`: a real tab in this mode's (tabs) layout (Timeline, Community).
   * `push`: a stack screen; the slot pushes it exactly as Tools does.
   */
  kind: 'tab' | 'push';
  /** The tab's route name (kind 'tab') or the path to push (kind 'push'). */
  route: string;
}

const tab = (id: 'timeline' | 'community', title: string, icon: IconName): SlotItem => ({ id, title, icon, kind: 'tab', route: id });

/** A pregnancy tool, with the title, icon and path its Tools row uses. */
// Charts and Birth plan are Plus features, but only Plus users can customise, so
// the picker needs no extra gating for them (spec §8).
const pregnancyTool = (id: string): SlotItem => {
  const f = FEATURE_BY_NAME[id];
  return { id, title: f.title, icon: f.icon as IconName, kind: 'push', route: f.route };
};

// Timeline and Community use the tab bar's own icons, so pinning them looks like today's bar.
const TIMELINE = tab('timeline', 'Timeline', 'calendar-clear-outline');
const COMMUNITY = tab('community', 'Community', 'people-outline');

/** What each mode offers for a slot, in the order the picker lists them (spec §2). */
export const SLOT_ITEMS: Record<TabBarMode, SlotItem[]> = {
  pregnancy: [
    TIMELINE,
    COMMUNITY,
    pregnancyTool('symptoms'),
    pregnancyTool('visits'),
    pregnancyTool('kickcounter'),
    pregnancyTool('contractiontimer'),
    pregnancyTool('checklist'),
    pregnancyTool('charts'),
    pregnancyTool('birthplan'),
  ],
  baby: [
    TIMELINE,
    COMMUNITY,
    { id: 'growth', title: 'Growth', icon: 'scale-outline', kind: 'push', route: '/baby/growth' },
    { id: 'health', title: 'Health & vaccines', icon: 'medical-outline', kind: 'push', route: '/baby/health' },
  ],
};

export type SlotIds = [string, string];

/** Today's bar (spec §3). "Reset to default" restores these. */
export const DEFAULT_SLOTS: Record<TabBarMode, SlotIds> = {
  pregnancy: ['timeline', 'community'],
  baby: ['timeline', 'community'],
};

const itemById = (mode: TabBarMode, id: unknown) =>
  typeof id === 'string' ? SLOT_ITEMS[mode].find((i) => i.id === id) : undefined;

/**
 * The two slot items for a mode. Not Plus (never subscribed or lapsed): the
 * defaults, whatever is stored. Plus: the stored choice, where never throws and
 * never gives an empty or repeated slot. Each valid stored slot is kept; a
 * missing, unknown or repeated one gets that slot's default (then the other
 * default, then the first free item). Covers new users, older apps and removed
 * features (spec §7).
 */
export function resolveTabBar(stored: unknown, mode: TabBarMode, isPlus: boolean): [SlotItem, SlotItem] {
  const raw = TAB_BAR_CUSTOMISE_REQUIRES_PLUS && !isPlus ? [] : Array.isArray(stored) ? stored : [];
  // First keep what's valid as stored (the first of a repeated pair wins)…
  const kept: (SlotItem | undefined)[] = [itemById(mode, raw[0]), itemById(mode, raw[1])];
  if (kept[0] && kept[0] === kept[1]) kept[1] = undefined;
  // …then fill the gaps.
  for (const slot of [0, 1] as const) {
    if (kept[slot]) continue;
    const fill = [DEFAULT_SLOTS[mode][slot], DEFAULT_SLOTS[mode][1 - slot], ...SLOT_ITEMS[mode].map((i) => i.id)]
      .map((id) => itemById(mode, id))
      .find((item) => item && !kept.includes(item));
    kept[slot] = fill;
  }
  return kept as [SlotItem, SlotItem];
}

/**
 * Put `id` in `slot`. Choosing what's already in the other slot swaps the two
 * (spec §4: that's how you reorder).
 */
export function swapSlots(current: SlotIds, slot: 0 | 1, id: string): SlotIds {
  const other = (1 - slot) as 0 | 1;
  const next: SlotIds = [...current];
  if (current[other] === id) next[other] = current[slot];
  next[slot] = id;
  return next;
}

/** The ids of an already-resolved bar. */
export const slotIds = (items: [SlotItem, SlotItem]): SlotIds => [items[0].id, items[1].id];

/** Timeline / Community when they aren't on the bar: Tools lists them under "Views" (spec §5). */
export function unpinnedViews(items: [SlotItem, SlotItem], mode: TabBarMode): SlotItem[] {
  return SLOT_ITEMS[mode].filter((i) => i.kind === 'tab' && !items.includes(i));
}

/** Where Tools → Views opens a tab: the mode's own tab route (switches tab, Back returns to Tools). */
export function viewPath(mode: TabBarMode, id: string): string {
  return mode === 'baby' ? `/baby/(tabs)/${id}` : `/(pregnancy)/(tabs)/${id}`;
}

/** Subtitles for Tools → Views rows. */
export const VIEW_SUBTITLES: Record<TabBarMode, Record<string, string>> = {
  pregnancy: { timeline: 'Review your journey so far', community: 'Connect with others at your stage' },
  baby: { timeline: 'Everything you\'ve logged, day by day', community: 'Talk with other parents' },
};
