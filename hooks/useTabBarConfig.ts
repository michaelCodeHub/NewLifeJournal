import { useCallback, useMemo } from 'react';
import { useOptionalAuth } from '../context/AuthContext';
import { useOptionalSubscription } from '../context/SubscriptionContext';
import { BABY_MODE_ENABLED } from '../constants/features';
import {
  DEFAULT_SLOTS,
  resolveTabBar,
  slotIds,
  swapSlots,
  TAB_BAR_CUSTOMISE_REQUIRES_PLUS,
  type SlotIds,
  type SlotItem,
  type TabBarMode,
} from '../constants/tabBar';
import { setTabBar } from '../services/firebase/tabBarService';

export interface TabBarConfig {
  /** The two slot items to draw (always valid, never repeated). */
  slots: [SlotItem, SlotItem];
  /** Whether this person may change them: Plus only (TAB_BAR_CUSTOMISE_REQUIRES_PLUS). */
  canCustomise: boolean;
  /** Put an item in a slot; picking the other slot's item swaps them. */
  setSlot: (slot: 0 | 1, id: string) => Promise<void>;
  /** Back to the mode's default (today's bar). */
  reset: () => Promise<void>;
}

/**
 * One mode's bottom-bar slots (QA F-05). Reads users/{uid}.tabBar from the
 * signed-in profile and falls back to the default for anything missing or
 * invalid, and entirely while not Plus (the stored value is never cleared).
 * Saving does nothing unless Plus. Changes show at once (the profile in memory is updated first) and
 * are then saved; if the save is rejected the old bar comes back and the
 * error is thrown for the caller's toast.
 */
export function useTabBarConfig(mode: TabBarMode): TabBarConfig {
  const auth = useOptionalAuth();
  const sub = useOptionalSubscription();
  const uid = auth?.user?.uid;
  const stored = auth?.userProfile?.tabBar;
  const canCustomise = !TAB_BAR_CUSTOMISE_REQUIRES_PLUS || !!sub?.isPremium;
  // Baby mode switched off: its config is ignored (spec §8). Not Plus: resolveTabBar
  // gives the defaults, and the stored choice is kept for when they resubscribe.
  const ignoreStored = mode === 'baby' && !BABY_MODE_ENABLED;

  const slots = useMemo(
    () => resolveTabBar(ignoreStored ? undefined : stored?.[mode], mode, canCustomise),
    [ignoreStored, stored, mode, canCustomise]
  );

  const save = useCallback(
    async (next: SlotIds) => {
      if (!auth || !uid || !canCustomise) return;
      const before = stored;
      auth.applyProfileChanges({ tabBar: { ...(before ?? {}), [mode]: next } });
      try {
        await setTabBar(uid, mode, next);
      } catch (err) {
        auth.applyProfileChanges({ tabBar: before });
        throw err;
      }
    },
    [auth, uid, canCustomise, stored, mode]
  );

  const setSlot = useCallback((slot: 0 | 1, id: string) => save(swapSlots(slotIds(slots), slot, id)), [save, slots]);
  const reset = useCallback(() => save([...DEFAULT_SLOTS[mode]] as SlotIds), [save, mode]);

  return { slots, canCustomise, setSlot, reset };
}
