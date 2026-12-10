# F-05 — Configurable bottom bar (v1)

Status: spec for Dev · Owner: PM · 2026-12-07
Source: client testing list "Nav: configurable bottom bar" → QA case NAV-04 (P1, Plus). Not in PRD_v1.0.md; the user kept it in v1 on 2026-12-07.
**Plus-only:** customising is a Plus feature (user decision, 2026-12-07). Free users always see the default bar.

## Background

- `main` had a 17-route bar that reshuffled itself by pregnancy stage, with a "More" sheet.
- `dev` replaced it on purpose with fixed, icon-only tabs: Home · Timeline · Community · Tools · Profile. Ask opens from the ✨ header button (`components/TabBar.tsx`). Every feature is listed in Tools.
- This spec keeps that calm, predictable bar and lets the user choose what goes in **two slots**. Nothing reorders itself.

## 1. Layout and fixed slots

The bar always has **5 tabs**:

`Home` · **slot A** · **slot B** · `Tools` · `Profile`

- **Locked:** Home (first), Tools (fourth), Profile (last).
  - Tools stays because it's where everything not on the bar lives.
  - Profile stays because it holds settings, account and the customise screen.
- **Configurable:** slots A and B only.
- The count is fixed at 5, so there's no minimum or maximum to handle and no overflow sheet.
- Ask isn't offered for a slot. It's always in the header.

## 2. What can go in a slot

| Pregnancy mode | Baby mode |
|---|---|
| Timeline | Timeline |
| Community | Community |
| Symptoms | Growth |
| Visits | Health & vaccines |
| Kick counter | |
| Contraction timer | |
| Checklist | |
| Charts *(Plus)* | |
| Birth plan *(Plus)* | |

Not offered: Reminders, Export, Share timeline. These are settings or one-off actions, not places you return to.

## 3. Defaults (= today's bar)

- Pregnancy: A = Timeline, B = Community
- Baby: A = Timeline, B = Community

"Reset to default" restores these.

## 4. Where the user customises it

**Location:** Profile → settings list → new row **"Bottom bar"**, next to Appearance. It opens a screen with:

- A preview of the 5 tabs (icons + labels) for the **current mode**. The screen edits the current mode only; the subtitle says so, e.g. "For your pregnancy journal".
- Two rows, "Second tab" and "Third tab", each showing the current choice. Tapping one opens a `Sheet` with the eligible list (single choice, the current choice marked).
- Choosing the item that's already in the other slot **swaps** the two. That's how the user reorders; no drag handles in v1.
- A **Reset to default** row, with a `ConfirmSheet`.
- Changes apply immediately (bar updates live), with a `useToast` "Bottom bar updated".

**Free users:**
- The "Bottom bar" row is **shown**, with the "Plus" tag, like Plus rows in Tools.
- It opens the same screen inside `PremiumGate`: a faded preview with the "Sample" pill and "See Plus". Nothing on it can be changed.

**Not in v1:** long-press/drag on the tab bar itself.

## 5. Where unpinned destinations go

Tools already lists every tool. Add a section **"Views"** at the top of Tools that lists **Timeline** and/or **Community** when they're *not* on the bar. Nothing ever becomes unreachable.

## 6. Tapping a tool in a slot

**How the bar is built** (decided after Dev's spike): every tab route stays registered, and the custom `TabBar` renders only the 5 configured items. Don't hide tabs with `href: null`: an unpinned Timeline opened from Tools or a deep link bounces to Home.

- **Timeline and Community** stay real tabs (as today).
  - When pinned, the tab shows as **selected** while it's open (icon colour, M3 indicator on Android, `accessibilityState={{ selected: true }}`).
  - When **not** pinned and opened from Tools → Views or a deep link, **Tools** shows as selected.
- **Tool screens** (Symptoms, Visits, Growth…) stay stack routes. Tapping the slot pushes the existing screen, exactly as from Tools.
  - The pushed screen covers the bar, so there's no selected state to show.
  - Back returns to the tab you came from.
  - Making tools real tabs is out of scope for v1.
- Deep links and web refresh still work (NAV-07/08).

**Icon and label:** the feature's existing icon and title (the same as its Tools row). VoiceOver label = title. The bar stays icon-only visually.

## 7. Storage and sync

**Store on `users/{uid}`, synced across devices:**

```
tabBar: { pregnancy: [slotA, slotB], baby: [slotA, slotB] }   // string ids
```

- Not health data, but don't send it to analytics in v1.
- `firestore.rules`:
  - add `tabBar` to `clientWritableUserFields()`;
  - validate that it's a map, with each key a list of size 2, values from the allowlist, and no duplicates.
- **Rules tests (`rules-tests/`):**
  - owner can write a valid config;
  - wrong length, unknown id, duplicate and another user's doc are all rejected.
- **Offline:** the write goes to the Firestore cache, and the bar updates from local state at once.
- **Missing or invalid field** (new user, older app, removed feature): fall back to that mode's default per slot. Never crash, never show an empty slot.

## 8. Unavailable features

- **Plus ends** (lapse, refund, downgrade): the bar shows the **defaults**, and the stored `tabBar` is **kept**, not cleared. If they resubscribe, their bar comes back.
  - Resolve this in the app: when the user isn't Plus, the bar = defaults, whatever is stored.
  - The rules don't check the subscription: the setting is cosmetic and the user's own data.
- **Plus tools in the picker** (Charts, Birth plan): Plus users can pick them like any other tool; no extra gating is needed.
- **Baby mode off** (`BABY_MODE_ENABLED = false`): the baby config is ignored and the customise screen only shows pregnancy.
- **Week-gated Home shortcuts** (kicks from week 20, contractions from 28) don't apply here. Tools shows them at any week, and so do slots.

## 9. Web

Same bar, same settings screen, same behaviour. Use the kit's `Sheet` (no native pickers). Check the web refresh on a pinned tool's URL.

## 10. Acceptance criteria (NAV-04 and new cases for QA)

1. Defaults match today's bar in both modes for a new account and an existing one.
2. Change slot A to Symptoms → the bar shows Symptoms in position 2 at once; Timeline appears under Tools → Views.
3. Pick the item already in the other slot → the slots swap.
4. Kill and restart the app → the choice persists. Sign in on a second device or web → same bar.
5. Pregnancy and baby configs are independent; switching mode shows that mode's bar.
6. Reset to default → confirm → default bar.
7. Free user: the Profile → "Bottom bar" row shows the Plus tag and opens the gated preview (Sample pill, "See Plus"); the bar is the default.
8. Corrupt or unknown stored id → that slot shows the default, no crash.
9. VoiceOver: each tab reads its title and selected state. Unpinned Timeline/Community opened from Tools → Views or a deep link: Tools reads as selected, with no bounce to Home.
10. Light and dark, iOS / Android / web.
11. Rules tests above pass; `npm test` and `npm run test:rules` are green.
12. A Plus user customises the bar, then Plus lapses (sandbox) → default bar. They resubscribe → the custom bar returns.

## Decided

- Customising is **Plus-only** (user, 2026-12-07), matching the testing list. Enforced in the app only; see §8.
