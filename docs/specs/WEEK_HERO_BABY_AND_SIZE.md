# PRD + Design — Week hero: bigger baby, plus a fruit/veg size picture

Status: **Rev 3, in build** (fruit view is the default, with a switch to the baby view; one picture at a time) · Owner: PM · Date: 2026-12-15
Source: user feedback (from the user's wife). "Show the baby development image more prominently… along with a fruit/vegetable comparison image."
Mockup: [`WEEK_HERO_mockup.html`](WEEK_HERO_mockup.html). It shows the Size view and the Baby view, light and dark, and the Week sheet.

---

## 1. Problem

The weekly "how big is my baby" moment is the main reason people open a pregnancy app every week. In Zamevi today it is under-sold:

- The baby illustration on Home is a **68 pt thumbnail** squeezed to the right of the "Week N" text (`app/(pregnancy)/(tabs)/home.tsx`, `babyFrame` 88 / `babyImage` 68).
- The size comparison is **text only**: a "Size: Banana" stat in the hero footer. There are no fruit/veg pictures anywhere in the app.
- The Week detail sheet (`components/WeekDetailModal.tsx`) has the same small art and a text-only size.

## 2. Goal and success measure

Make the week's baby picture plus its size comparison the first thing you see on Home. It should feel like a weekly reveal people come back for.

- Primary: more weekly return visits. Measure with the existing `screen_view` for Home, as weekly active pregnancy users. Check this 4 weeks before and after release. No new analytics events and no health data. The week number is already not sent.
- Secondary: more taps on the hero that open the Week sheet. A tap opens the sheet, so the existing screen event for the sheet covers this if it is tracked. If it is not, EM to confirm before adding anything. Any new event must use the `ALLOWED_PARAMS` allowlist and be consent-gated.

## 3. Research summary (done by PM in place of S&O; the S&O session was not running)

- **Every major competitor leads with this.** The Bump, Pregnancy+, Ovia and Preggers all show baby plus size comparison as the home centrepiece. Several pair a 3D or illustrated baby with a separate comparison picture.
- **Themes are a known nice-to-have.** Ovia lets users switch between fruit/veg, animals, pastries and "fun & games". Pregnancy+ offers fruits, animals and sweets. Users who mention it like the switch.
- **Known criticism: inconsistent or wrong comparisons.** Reviewers call some sequences erratic, for example lettuce, then kale, then cauliflower. Press noted fruit that did not match the stated length. A 2026 academic paper (IJOC) found users want the comparisons to be accurate.
- **Some users dislike food comparisons**, for example the baked-goods theme, because of nausea or diet. Fruit and veg is the least-objected-to default.
- **Takeaway for us:** make it big and pretty, **fix our list so it is consistent with our length and weight numbers**, and keep themes for later.

Sources: The Bump App Store listing (apps.apple.com/app/id568940747), Ovia (apple.co/2NBcKNX), Pregnancy+ (apps.apple.com/ae/app/id505864483), Preggers (apps.apple.com/app/id1363479578), IJOC 2026 "Pregnancy App Size Comparisons" (ijoc.org/index.php/ijoc/article/download/26368/5485/112133), Gizmodo AU (gizmodo.com.au/?p=1925808).

## 4. Scope

**Revision 2 (2026-12-15, user's direction):** the fruit/veg picture is the **default, full-size view**. The baby illustration is the second view, and the user can **switch between the two**. Phases A and B from revision 1 are merged, because the default view needs the fruit art.

### In
1. **Two-view Home hero** (§6.1). **Size view (default):** a large fruit/veg picture with "About the size of a **banana**". **Baby view:** a large baby illustration with "How your baby looks this week". A switch moves between them, and the choice is remembered.
2. **One picture at a time.** Only the selected view's picture is shown; there is no companion chip. Rev 3, 2026-12-18, the user's direction: "just show one pic at a time and transition to other when switched".
3. **Week sheet** gets the same switch and picture. It shares the remembered choice.
4. **38 fruit/veg illustrations** (weeks 3–40). This is now a **ship blocker**: it is the default view. See §6.5.
5. **Trim of the baby art padding** (§6.1) and the **data clean-up** (§7).

### Out (post-v1 backlog)
- More comparison themes (animals, everyday objects). The two-view switch is built so that a third view can be added later. Candidate Plus perk.
- 3D or animated baby. Swipe-through weeks on Home, since the sheet already steps weeks.
- Baby-mode equivalent (month-by-month).

## 5. Requirements

| # | Requirement | Priority |
|---|---|---|
| R1 | The Home hero shows one large picture (disc ≥168 pt on a 375 pt-wide phone), centred and above the fold. **Default is the Size view** (fruit/veg). | P0 |
| R2 | **View switch:** a two-option pill, "Size" and "Baby", with an icon and label each, at the top of the picture area. Changing it replaces the picture with the other view's picture. | P0 |
| R3 | **The choice is remembered** on the device in AsyncStorage (key `weekHero.view`, values `size` or `baby`) and is shared by Home and the Week sheet. It is not stored in Firestore, so no rules change is needed. A fresh install defaults to `size`. | P0 |
| R4 | Line under the picture. Size view: "About the size of a **{item}**", with the right "a"/"an" via `sizeOfPhrase()`. Baby view: "How your baby looks this week", **except when the week has no fruit art (R9)**: then the Baby view keeps "About the size of a {item}", so the size never disappears from Home. Weeks 3–6 add the caption "Tiny! About 1 mm". | P0 |
| R5 | Length and weight stay in the hero stats row in both views. The "Size" stat is removed because the line says it. | P0 |
| R6 | The hero is three tap areas: the main area (week text), which carries the full R10 label; the switch; and the picture plus details below it. The main area and the picture/details both open the Week sheet. The switch is its own touch target, at least 44 pt, and **does not** open the sheet. | P0 |
| R7 | Week sheet: the same switch, a large disc (≥140 pt); the prev/next stepper updates the picture. | P0 |
| R8 | Swap motion: a 200 ms crossfade inside the one disc, from the current picture to the other. There is no chip. Reduce Motion means an instant swap. (Rev 3b, 2026-12-18: the user chose the crossfade back.) | P1 |
| R9 | Fruit art comes from a local asset map `constants/sizeComparisonImages.ts`, the same pattern as `pregnancyGrowthImages.ts`. **If a week has no fruit art**, show the Baby view and hide the switch for that week. Never show a broken image. | P0 |
| R10 | Accessibility: the switch is a radio group ("Size view, selected"). The hero label reads e.g. "Week 20 of 40. Your baby is about the size of a banana, 6.5 inches, 10.6 ounces. Opens this week's details." The pictures are decorative. Dynamic Type XL+ shrinks the disc to 128 pt rather than clipping text. | P0 |
| R11 | Light and dark both correct. The discs stay white or very light in dark mode. | P0 |
| R12 | No layout jump while week info loads: the line keeps its height and shows a skeleton. | P1 |
| R13 | Weeks 1–2 and after the birth (`isCompleted`): no switch, Baby view only (§6.4). This applies to the hero **and** the Week sheet. | P0 |
| R14 | Assets: ≤25 KB each (WebP); the fruit set ≤1 MB total; bundled locally for offline use. | P1 |
| R15 | Analytics: one event, `week_hero_view_changed`, with param `view` (`size`/`baby`), to see which view people prefer. Add `view` to `ALLOWED_PARAMS`. Consent-gated. No week number or other health data. | P1 |

## 6. Design

### 6.1 Home hero (Size view is the default)

```
┌──────────────────────────────────────────┐
│ [2nd trimester]                    20/40 │
│ Week 20                                  │  display, white
│ 140 days to go · Due Apr 30              │
│                                          │
│            ( 🍌 Size | 👶 Baby )          │  pill switch, selected = white fill
│            ╭──────────╮                  │
│            │  BANANA  │                  │  big disc 168pt: the selected view only
│            │  168pt   │                  │  (switch = 200 ms crossfade)
│            ╰──────────╯                  │
│      About the size of a **banana**      │  headline, centred
│ ▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░                    │  progress
│ Length 6.5 in   │   Weight 10.6 oz       │
└──────────────────────────────────────────┘
```

- **Switch:** a pill on the gradient. The track is `HERO.fill`; the selected segment is white with teal text; the unselected one has `HERO.soft` text. It is centred above the disc.
- **Big disc:** white at 94%, 168 pt; the art fills about 75% of it.
- **Baby art padding fix:** in the current `week-NN.webp` files, the baby takes up only about 50% of the canvas. Do a **one-time trim** of all 40, cropping to the content plus 8% padding, using a script in `scripts/`. Commit the results and check each week by eye. Do not scale at runtime.
- **Entrance:** on the first open of a new week, the big picture scales in from 0.92 to 1. Reduce Motion skips this.
- **Height:** the hero grows from about 230 pt to about 410 pt. **Short screens (window height ≤ 700 pt, e.g. iPhone SE):** disc 136 pt, and the switch/caption gaps are one SPACE step tighter. The whole hero, including Length/Weight, must sit above the tab bar; only "Log today" may fall below the fold. (Ruled 2026-12-16 after the QA first look.)

### 6.2 Week sheet
Under the title: the same pill switch. Below it: prev and next buttons around a 140 pt disc. Then the line from R4, and a muted caption: "{length} · {weight}". At week 21, add the footnote from §7.

### 6.3 Type and tokens
Use only kit `Text` variants and the existing `HERO` ink colours. No new tokens.

### 6.4 Edge states
| State | Hero shows |
|---|---|
| Weeks 1–2 | Baby view only, no switch. The line reads "Your journey is just beginning". |
| Week 3 (Pinhead) | Size view shows a dot on a fingertip outline (see §6.5). |
| No fruit art for this week | Baby view, no switch (R9). |
| Week info loading | The picture shows, because it is local. The line is a skeleton. |
| After birth (`isCompleted`) | Current "{name} is here" layout with week-40 baby art. No switch. |
| Dynamic Type XL+ | Disc 128 pt; the line wraps to 2 lines. |

### 6.5 Art direction for the fruit/veg set (ship blocker)
- 38 square 1024² masters, exported as 512² WebP, with transparent backgrounds. **This is now the hero, so it gets full, natural colour:** a real banana yellow, avocado green and so on, kept soft and slightly desaturated. Flat vector with light shading only. The style matches the baby set so the pair looks like one family.
- One object, centred, filling about 80% of the frame. No faces, characters or text.
- **Must be original.** Do not trace or adapt competitors' art (The Bump, BabyCenter, Ovia and others).
- Tiny items (pinhead, poppy seed, sesame, lentil) are drawn large on their own. **Drop the fingertip idea.** The Midjourney test of it (2026-12-15) gave unsettling hands, and a seed on a fingertip reads like a face. The UI adds a caption for the scale instead: "Tiny! About 1 mm" (weeks 3–6 only).
- **Production method (tested 2026-12-15):** Midjourney v9, `--style raw`, plus `--sref` pointing at the approved banana (job d2eafd7d…, image 3). It uses one shared prompt template: "flat vector illustration of a single whole {item}, centered, filling most of the frame, soft muted natural {colour} with subtle gentle shading, no outlines, minimalist modern app illustration style, clean plain pure white background --ar 1:1 --style raw --sref {url} --no text, face, eyes, hands, shadow, background objects". The white background is removed in the export script. Give the exact variety where shape matters: "Hass avocado, dark pebbled skin". Otherwise it drifts toward pear shapes.
- **Who makes these** is the same open question as the Zamevi logo, icon and splash, so they can go to the same designer, or be AI-generated with a human clean-up and licence check on every image.

## 7. Data clean-up (`babySize`)

The current list has duplicates and odd jumps, which is exactly the criticism above:

- **Cantaloupe** appears twice, at weeks 24 and 34. **Cauliflower** appears twice, at weeks 25 and 27.
- **Squash** at week 32 is effectively a repeat of **Butternut squash** at week 29.
- **Scallion** at week 26 is a long, thin, light item sitting between heavier ones.

Rule: each week's item is unique, roughly matches that week's stated length and weight, and grows week on week. Prefer fruit and veg that are familiar worldwide, since there is Canada and India launch interest.

| Week | Length / weight (ours) | Now | Proposed |
|---|---|---|---|
| 24 | 11.8 in / 1.3 lb | Cantaloupe (dup of 34) | **Corn on the cob** |
| 26 | 14 in / 1.7 lb | Scallion | **Zucchini** |
| 27 | 14.4 in / 2 lb | Cauliflower (dup of 25) | **Broccoli** |
| 32 | 16.7 in / 3.8 lb | Squash (≈ week 29) | **Small pumpkin** |

All other weeks stay as they are. Weeks 1–2 have no item ("Not yet conceived"). Week 3 "Pinhead" stays as is: it is not food, and its art is a simple dot with a fingertip scale cue. That makes **38 pictures** in total (weeks 3–40).

Note: length jumps from 6.5 in to 10.5 in between weeks 20 and 21, because measuring switches from crown-to-rump to crown-to-heel. That is standard, but it looks like an error. The Week sheet should show a one-line muted footnote at week 21: "From this week, length is measured head to heel."

EM/Dev: change only `babySize` in `constants/pregnancyWeeks.ts`, add a Jest test that the 38 items for weeks 3–40 are unique, and re-seed `pregnancyWeeks` with `seedWeekData.js`. The re-seed is a production write, so it needs the user's go-ahead like any deploy. The AI chat reads this collection, so the change carries through there too.

## 8. Engineering notes (for EM)
- Files: `app/(pregnancy)/(tabs)/home.tsx` (hero), `components/WeekDetailModal.tsx`, `constants/pregnancyWeeks.ts`, new `constants/sizeComparisonImages.ts`, new `hooks/useWeekHeroView.ts` (AsyncStorage-backed, shared by Home and the sheet), new `lib/journal.ts` helper `sizeOfPhrase(item)` for the a/an logic, plus a unit test.
- No Firestore schema or rules change; local assets only.
- Respect `useReducedMotion` for the entrance.
- Tests: snapshot-free. Write unit tests for `sizeOfPhrase` and for the uniqueness and asset-map coverage of weeks 3–40.

## 9. Open decisions for the user
1. **Who makes the 38 fruit/veg pictures**: the same designer as the logo, or AI-generated plus clean-up. This now gates the whole feature.
2. **Release timing.** Recommend: build the two-view hero now behind R9's fallback, so the Baby view shows until the art is in, and ship it in v1 if the art lands in time, otherwise v1.1. The code is safe to ship without art.
3. **Approve the §7 data replacements** (weeks 24, 26, 27, 32).
