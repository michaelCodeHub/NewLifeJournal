/**
 * QA F-05: configurable bottom bar. The stored config is untrusted (new users,
 * older apps, removed features), so resolving it must always give two valid,
 * different slots. The rules allowlist must match the app's.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { updateDoc } from 'firebase/firestore';
import {
  DEFAULT_SLOTS,
  resolveTabBar,
  SLOT_ITEMS,
  slotIds,
  swapSlots,
  TAB_BAR_CUSTOMISE_REQUIRES_PLUS,
  unpinnedViews,
  type TabBarMode,
} from '../../constants/tabBar';
import { setTabBar } from '../../services/firebase/tabBarService';

jest.mock('../../config/firebase', () => ({ db: {} }));

// Plus users' bars (customising is Plus-only); the free / lapsed cases are below.
const ids = (stored: unknown, mode: TabBarMode = 'pregnancy', isPlus = true) => slotIds(resolveTabBar(stored, mode, isPlus));

describe('resolveTabBar', () => {
  it('defaults are today\'s bar in both modes', () => {
    expect(ids(undefined, 'pregnancy')).toEqual(['timeline', 'community']);
    expect(ids(undefined, 'baby')).toEqual(['timeline', 'community']);
  });

  it('keeps a valid choice', () => {
    expect(ids(['symptoms', 'charts'])).toEqual(['symptoms', 'charts']);
    expect(ids(['community', 'timeline'])).toEqual(['community', 'timeline']);
    expect(ids(['health', 'growth'], 'baby')).toEqual(['health', 'growth']);
  });

  it.each([
    ['null', null, ['timeline', 'community']],
    ['a string', 'symptoms', ['timeline', 'community']],
    ['a map', { 0: 'symptoms' }, ['timeline', 'community']],
    ['empty list', [], ['timeline', 'community']],
    ['one item', ['symptoms'], ['symptoms', 'community']],
    ['unknown id', ['gone', 'visits'], ['timeline', 'visits']],
    ['numbers', [1, 2], ['timeline', 'community']],
    ['other mode\'s id', ['growth', 'symptoms'], ['timeline', 'symptoms']],
    ['repeated id', ['visits', 'visits'], ['visits', 'community']],
    ['bad A whose default is in B', ['gone', 'timeline'], ['community', 'timeline']],
    ['both defaults swapped then one bad', ['community', 'gone'], ['community', 'timeline']],
    ['too long', ['visits', 'symptoms', 'charts'], ['visits', 'symptoms']],
  ])('falls back per slot, never empty or repeated: %s', (_label, stored, expected) => {
    expect(ids(stored)).toEqual(expected);
  });

  it('a pregnancy-only tool stored for baby mode falls back', () => {
    expect(ids(['symptoms', 'growth'], 'baby')).toEqual(['timeline', 'growth']);
  });
});

describe('Plus-only (spec §8)', () => {
  const stored = ['symptoms', 'charts'];
  it('free: always the defaults, whatever is stored', () => {
    expect(ids(stored, 'pregnancy', false)).toEqual(['timeline', 'community']);
    expect(ids(['health', 'growth'], 'baby', false)).toEqual(['timeline', 'community']);
    expect(ids(undefined, 'pregnancy', false)).toEqual(['timeline', 'community']);
  });
  it('Plus: the stored choice', () => {
    expect(ids(stored, 'pregnancy', true)).toEqual(['symptoms', 'charts']);
  });
  it('lapsed then resubscribed: defaults while lapsed, the same stored choice back after', () => {
    const before = JSON.stringify(stored);
    expect(ids(stored, 'pregnancy', true)).toEqual(['symptoms', 'charts']);
    expect(ids(stored, 'pregnancy', false)).toEqual(['timeline', 'community']);
    expect(ids(stored, 'pregnancy', true)).toEqual(['symptoms', 'charts']);
    expect(JSON.stringify(stored)).toBe(before); // resolving never changes what's stored
  });
  it('the gating flag is on', () => {
    expect(TAB_BAR_CUSTOMISE_REQUIRES_PLUS).toBe(true);
  });
});

describe('swapSlots', () => {
  it('replaces the slot', () => {
    expect(swapSlots(['timeline', 'community'], 0, 'symptoms')).toEqual(['symptoms', 'community']);
    expect(swapSlots(['timeline', 'community'], 1, 'charts')).toEqual(['timeline', 'charts']);
  });
  it('picking the other slot\'s item swaps them', () => {
    expect(swapSlots(['timeline', 'community'], 0, 'community')).toEqual(['community', 'timeline']);
    expect(swapSlots(['symptoms', 'visits'], 1, 'symptoms')).toEqual(['visits', 'symptoms']);
  });
  it('picking the same item is a no-op', () => {
    expect(swapSlots(['timeline', 'community'], 0, 'timeline')).toEqual(['timeline', 'community']);
  });
});

describe('unpinnedViews (Tools → Views)', () => {
  it('lists Timeline / Community only when not on the bar', () => {
    expect(unpinnedViews(resolveTabBar(undefined, 'pregnancy', true), 'pregnancy')).toEqual([]);
    expect(unpinnedViews(resolveTabBar(['symptoms', 'community'], 'pregnancy', true), 'pregnancy').map((i) => i.id)).toEqual(['timeline']);
    expect(unpinnedViews(resolveTabBar(['growth', 'health'], 'baby', true), 'baby').map((i) => i.id)).toEqual(['timeline', 'community']);
    // Lapsed: back on the default bar, so nothing is listed under Views.
    expect(unpinnedViews(resolveTabBar(['growth', 'health'], 'baby', false), 'baby')).toEqual([]);
  });
});

describe('slot items (spec §2)', () => {
  it('offers exactly the spec lists, never Ask / Reminders / Export / Share', () => {
    expect(SLOT_ITEMS.pregnancy.map((i) => i.id)).toEqual([
      'timeline', 'community', 'symptoms', 'visits', 'kickcounter', 'contractiontimer', 'checklist', 'charts', 'birthplan',
    ]);
    expect(SLOT_ITEMS.baby.map((i) => i.id)).toEqual(['timeline', 'community', 'growth', 'health']);
    for (const mode of ['pregnancy', 'baby'] as const) {
      for (const i of SLOT_ITEMS[mode]) {
        expect(i.title).toBeTruthy();
        expect(i.icon).toBeTruthy();
        // A tab's route is its tab name; a pushed tool's is a path.
        if (i.kind === 'tab') expect(i.route).toBe(i.id);
        else expect(i.route.startsWith('/')).toBe(true);
      }
      for (const d of DEFAULT_SLOTS[mode]) expect(SLOT_ITEMS[mode].some((i) => i.id === d)).toBe(true);
    }
  });

  it('pushed tools use the same title and path as their Tools row', () => {
    expect(SLOT_ITEMS.pregnancy.find((i) => i.id === 'visits')).toMatchObject({ title: 'Hospital visits', kind: 'push', route: '/(pregnancy)/visits' });
    expect(SLOT_ITEMS.baby.find((i) => i.id === 'health')).toMatchObject({ title: 'Health & vaccines', route: '/baby/health' });
  });
});

it('firestore.rules allows exactly the app\'s ids per mode', () => {
  const rules = readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8');
  const fn = rules.slice(rules.indexOf('function tabBarIds'), rules.indexOf('function validTabSlots'));
  const lists = [...fn.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].split(',').map((s) => s.trim().replace(/'/g, '')));
  expect(lists).toEqual([SLOT_ITEMS.pregnancy.map((i) => i.id), SLOT_ITEMS.baby.map((i) => i.id)]);
  expect(rules).toMatch(/function clientWritableUserFields\(\) \{\s*return \[[^\]]*'tabBar'\]/);
});

it('setTabBar writes only that mode\'s key on the user doc', async () => {
  (updateDoc as jest.Mock).mockResolvedValueOnce(undefined);
  await setTabBar('u1', 'baby', ['growth', 'timeline']);
  expect(updateDoc).toHaveBeenLastCalledWith(undefined, { 'tabBar.baby': ['growth', 'timeline'] });
});
