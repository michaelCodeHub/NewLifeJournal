import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { trackEvent } from '../services/monitoring/analytics';

/**
 * Which big picture the week hero shows: the fruit/veg size comparison or the
 * baby illustration (docs/specs/WEEK_HERO_BABY_AND_SIZE.md R2–R3).
 *
 * Kept on the device only (AsyncStorage, not Firestore) and shared by Home and
 * the Week sheet: one module-level value with subscribers, so switching in the
 * sheet also switches Home. A fresh install starts on 'size'.
 */
export type WeekHeroView = 'size' | 'baby';
export const WEEK_HERO_VIEW_KEY = 'weekHero.view';
export const DEFAULT_WEEK_HERO_VIEW: WeekHeroView = 'size';

const isView = (v: unknown): v is WeekHeroView => v === 'size' || v === 'baby';

let current: WeekHeroView = DEFAULT_WEEK_HERO_VIEW;
let loading: Promise<void> | null = null;
let changedByUser = false;
const listeners = new Set<(v: WeekHeroView) => void>();
const emit = () => listeners.forEach((l) => l(current));

const load = () => {
  loading ??= AsyncStorage.getItem(WEEK_HERO_VIEW_KEY)
    .then((stored) => {
      // A tap before the stored value arrived wins over it.
      if (!changedByUser && isView(stored) && stored !== current) {
        current = stored;
        emit();
      }
    })
    .catch(() => undefined);
  return loading;
};

/** Sets the view everywhere, saves it, and records which view people pick. */
export const setWeekHeroView = (next: WeekHeroView): void => {
  if (next === current) return;
  changedByUser = true;
  current = next;
  emit();
  AsyncStorage.setItem(WEEK_HERO_VIEW_KEY, next).catch(() => undefined);
  trackEvent('week_hero_view_changed', { view: next });
};

export function useWeekHeroView(): [WeekHeroView, (next: WeekHeroView) => void] {
  const [view, setView] = useState<WeekHeroView>(current);
  useEffect(() => {
    listeners.add(setView);
    setView(current);
    load();
    return () => {
      listeners.delete(setView);
    };
  }, []);
  const set = useCallback((next: WeekHeroView) => setWeekHeroView(next), []);
  return [view, set];
}

/** Tests only: forget the in-memory value so the next hook reads storage again. */
export const __resetWeekHeroViewForTests = () => {
  current = DEFAULT_WEEK_HERO_VIEW;
  loading = null;
  changedByUser = false;
  listeners.clear();
};

/* ------------------------------------------------ "new week" entrance (§6.1) */

export const WEEK_HERO_SEEN_KEY = 'weekHero.lastSeenWeek';

/**
 * True once, the first time the hero shows a week it hasn't shown before, so it
 * can play its entrance. Resolves after reading storage; false until then.
 */
export function useIsNewWeek(week: number, enabled: boolean): boolean {
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    if (!enabled || !week) return;
    let cancelled = false;
    AsyncStorage.getItem(WEEK_HERO_SEEN_KEY)
      .then((seen) => {
        if (cancelled || seen === String(week)) return;
        setIsNew(true);
        AsyncStorage.setItem(WEEK_HERO_SEEN_KEY, String(week)).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [week, enabled]);
  return isNew;
}
