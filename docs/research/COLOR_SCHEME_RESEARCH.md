# Zamevi colour scheme — research report

Author: Theo (S&O) · Date: 2026-12-19 · Requested by: Maya (EM), for the user
Status: research only. No code changed. All hex values below were checked with the WCAG 2.x contrast formula (script run locally; ratios given to 2 dp).

---

## TL;DR

**Keep teal as the one brand and action colour in both modes. Fix the contrast failures first. Then, as a small optional step, give baby mode its own hero gradient (a warm clay) while buttons, links and tabs stay teal everywhere.**

That is option (d) below, "one brand, mode-coloured hero only". It is a lighter version of (b).

- The current palette is sound in shape (calm, gender-neutral, medical-trust teal, one accent used sparingly), but it has **real AA failures**:
  - white text on the Home/Login hero gradient (2.42–3.53 : 1);
  - light-mode `textMuted` (2.78–2.96 : 1, used in about 123 places);
  - light-mode `green`, `orange` and `gold` when used as text (3.18–4.04 : 1).
- Competitors are almost all **pink/purple**: Flo, Ovia, What to Expect, Glow Nurture, Pregnancy+, The Bump. Teal sets us apart; only Huckleberry (baby-only) sits near it. Keep it.
- Switching the *whole* accent per mode (full option b) or colour-coding by feature or trimester (option c) costs far more. It also risks clashing with the six semantic tones we already use (visits green, symptoms orange, milestones gold, kicks plum, contractions red, AI teal).
- **Store screenshots** must be redone after the contrast fix anyway, because the hero is in every screenshot. Doing the baby hero at the same time adds no extra screenshot round.

---

## 1. What we use today

Source: `context/ThemeContext.tsx` (`LIGHT_COLORS`, `DARK_COLORS`, `BRAND_GRADIENT`), `components/ui/README.md`, `components/ui/Brand.tsx`.

### Palette

| Token | Light | Dark | Notes |
|---|---|---|---|
| background / surface | `#FFFFFF` | `#0B1011` / `#121919` | cool near-white / near-black teal-grey |
| card | `#F6F8F8` | `#131A1B` | |
| textPrimary | `#0F1718` | `#ECF1F1` | |
| textSecondary | `#5A6667` | `#A1ADAE` | |
| textMuted | `#8D989A` | `#6A7677` | **light fails AA** |
| primary (logo teal) | `#3AA3A9` | `#3AA3A9` | icons, fills, not text on white |
| primaryDark (actions) | `#227B81` | `#62BEC3` | buttons and links |
| onPrimary | `#FFFFFF` | `#04191A` | |
| green / orange / red / gold / plum / blue | `#2F8F5B` `#C7701F` `#C9433A` `#A9831A` `#7457B3` `#3C6FD1` | `#6CC38F` `#E9A15B` `#EE8378` `#E2C16A` `#AE97E8` `#8AAEF2` | semantic tones; each has a `*Tint` |
| BRAND_GRADIENT | `#52B5B9 → #3AA3A9 → #2D969C` | same | hero cards; text on it is white |

The design direction is "Linear × Plum": calm, quiet, hairline borders, with teal used sparingly for what you can act on.

### How it's applied per mode

- **Pregnancy and baby use the identical theme.** No token changes by mode.
- The hero uses `<BrandGradient>` in three places: `app/(pregnancy)/(tabs)/home.tsx` (Week card), `app/baby/(tabs)/home.tsx` (baby hero) and `app/(auth)/login.tsx`.
- Each of those three files has a local `HERO` object with white text at different opacities:
  - `ink` #FFF
  - `soft` 86%
  - `faint` 62%
  - `line` 22%
  - `fill` 16%
- Mode identity today comes only from content (baby illustration vs baby photo, labels), not colour.
- Usage scale:
  - 91 files use `useTheme`/`makeStyles`;
  - `primaryDark` is referenced 55×, `primaryLight` 14×, `primary` 8×;
  - `tone=` props: plum 20, green 18, teal 12, red 10, orange 8, gold 8, blue 4.
  - Hex values in screens appear only in the 3 hero files, `Calendar.tsx` and `Brand.tsx`. The tokens are well contained.
- Native: `app.json` splash/adaptive-icon background `#3AA3A9`, dark splash `#0B1011`.

### Contrast audit (WCAG AA: 4.5 : 1 normal text, 3 : 1 large text ≥ 18.66px bold / 24px, and 3 : 1 for UI parts)

| Pair | Ratio | Result |
|---|---|---|
| L textPrimary on white | 18.17 | ✅ |
| L textSecondary on white / card | 5.95 / 5.58 | ✅ |
| **L textMuted on white / card** | **2.96 / 2.78** | ❌ fails even large text |
| L primary teal on white | 3.00 | ⚠️ icons/large only (README already says so) |
| L white on primaryDark (buttons) | 4.98 | ✅ |
| L primaryDark on primaryLight (tinted button) | 4.42 | ⚠️ just under 4.5 for small text |
| **L green on white** | **4.04** | ⚠️ large/UI only |
| **L orange on white / on orangeTint** | **3.64 / 3.25** | ⚠️ large/UI only |
| L red on white | 4.83 | ✅ |
| **L gold on white / on goldTint** | **3.53 / 3.18** | ⚠️ large/UI only |
| L plum / blue on white | 5.59 / 4.79 | ✅ |
| **Hero: white on gradient start `#52B5B9`** | **2.42** | ❌ |
| Hero: white on gradient mid / end | 3.00 / 3.53 | ⚠️ large only |
| **Hero: `soft` 86% white on start** | **2.17** | ❌ (the "days to go · Due …" callout line) |
| **Hero: `faint` 62% white on start / mid** | **1.76 / 2.04** | ❌ (captions, stat labels) |
| D textPrimary / textSecondary | 16.80 / 8.30 | ✅ |
| D textMuted on bg / surface | 4.08 / 3.79 | ⚠️ large only |
| D all semantic tones on bg | 7.4–11.0 | ✅ |
| D onPrimary on primaryDark | 8.34 | ✅ |
| Borders (L 1.18–1.37, D 1.21–1.47) | — | OK as decoration. Not OK if a border is the *only* edge of an input (WCAG 1.4.11 needs 3 : 1). iOS fields are filled, so fine; check Android outlined fields' rest state. |

**Biggest issue:**
- The hero is the first thing on Home and on every store screenshot, and its small text fails badly in both themes. The gradient is the same in dark mode.
- The "Week N" display text is large and is borderline at the gradient's light corner.
- `Size / Length / Weight` stat labels and the trimester chip are small and fail.

---

## 2. Competitors

Checked from the US App Store listings (screenshots and headers) on 2026-12-19, plus published sources where they exist. Brand guides for most of these aren't public, so "colour" means what the listing and screenshots show.

| App | Main colour(s) | Changes colour pregnancy → baby? | Notes |
|---|---|---|---|
| **Flo** | Pink (`#FF5A7D` "Wild Watermelon" per Brandfetch) + lavender screens | No. Pregnancy is a *mode* inside the same pink app | Cycle-first brand; pregnancy mode hides irrelevant UI (Readymag case study) |
| **Ovia** (Labcorp) | Magenta/pink header on the Cycle & Pregnancy listing | **Separate apps** per stage (Fertility, Pregnancy, Parenting) | US listing for the Pregnancy & Baby app (id719135369) returned 404 on 2026-12-19; DesignRush notes "bright accent colors and color-coded icons for different entries" |
| **What to Expect** (Everyday Health) | Purple + mint/teal secondary, coral accents | No. One app, same purple | Purple is the brand; mint backs the screenshots |
| **BabyCenter** (Everyday Health) | Royal blue + white, warm photo imagery | No | Pregnancy app "expanded through baby's first year" in 2016 without a colour change |
| **The Bump** (The Knot) | Navy + lavender, colourful food illustrations | No | Colour comes from illustration, not the UI |
| **Pregnancy+** (Philips) | Warm terracotta/blush + white, pale mint | No (separate "Baby+" app) | Very photo-led |
| **Glow Nurture / Glow Baby** | Nurture: deep plum/mauve-pink. Glow Baby: warm honey yellow | **Yes**: separate apps with a different colour per stage, one subscription | The clearest precedent for "a colour per stage" |
| **Huckleberry** | Soft aqua/sky-teal gradients | Baby only | Editors' Choice; the nearest colour neighbour to us, but a different stage |

**What this tells us**

1. The pregnancy category is dominated by **pink → purple**. A teal pregnancy app is distinctive on the store shelf and in search results.
2. **No single-app competitor switches its UI colour between pregnancy and baby.** The ones that differ by stage (Glow, Ovia, Philips) do it with **separate apps**, where colour is the app identity.
   - Inside one app, a mode switch with a new accent is unproven but not harmful.
   - It helps the user know "which mode am I in?", which matters for us because a user with a newborn may still read old pregnancy content.
3. Most competitors get warmth from **imagery** (babies, fruit, photos) rather than from the UI colour. This fits the Week hero work in `docs/specs/WEEK_HERO_BABY_AND_SIZE.md`: the fruit and baby pictures will carry warmth, so the UI can stay calm.

---

## 3. Colour psychology and audience

- **Calm vs energetic.**
  - The audience is often anxious, tired and using the app at 3 a.m. Calm, low-saturation colour fits better than energy.
  - Blue and green are the most widely associated with calm and trust in health apps; blue is by far the most common healthcare colour (99designs).
  - Turquoise/teal is described as "calm, peace and tranquility", and teal sits between the two trust colours.
  - The evidence is mostly practitioner writing, not controlled studies. A Southampton study of digital health sites found that *simplicity and craftsmanship* drive trust more than any single hue. So contrast and polish matter more than which hue we pick.
- **Gender-neutral.**
  - UK parents are moving away from pink-for-girl / blue-for-boy. In a Next survey of 2,000 parents, 57% chose neutrals, grey or yellow, and only 36% chose traditional pink/blue.
  - Dulux found about two-thirds of expectant parents say the baby's gender isn't a priority in decorating.
  - Yellow and sage are the common "neutral" picks.
  - Teal is already neutral. **Avoid** a baby-blue or baby-pink mode accent; either reads as gendered. Warm clay/apricot, honey and sage read as neutral.
- **Cultural (Canada, UK, US, India).**
  - Canada, UK and US share broadly Western associations.
  - **India**:
    - white is linked to mourning in many communities (though not all; parts of the South use it for celebration);
    - **red is auspicious** (weddings, celebrations) rather than "danger";
    - saffron/yellow are positive.
  - Implications:
    - (1) Don't lean on a stark all-white "celebration" screen (e.g. "Baby has arrived") without warm colour.
    - (2) Our red tone for contractions and errors works through icon + label, not colour alone. Keep it that way: never rely on red alone to mean "danger" (this is also WCAG 1.4.1).
    - (3) Warm clay/saffron-adjacent hues read positively in India.
- **Health/medical trust signals.**
  - Restraint, legible type, high contrast, consistent colour meaning (one action colour), and no candy-bright saturation.
  - Apple's HIG says to use accent colour "sparingly" in non-game apps. Material treats secondary colour as optional and for "select parts" of the UI.
  - Our current direction already follows this. Adding colours per feature works against it.

---

## 4. Options

Cost estimates come from the token usage counts above.

### (a) Keep the current palette as is

- **Pros:** zero work; already distinctive (teal vs a pink/purple field), calm, neutral, consistent.
- **Cons:**
  - Leaves the AA failures in place (hero, `textMuted`, semantic text tones). This is an accessibility risk, and both App Store reviewers and users notice faint text.
  - No colour cue for which mode you're in.
- **Build cost / risk:** none. **Not recommended**, because the contrast fixes are needed regardless.

### (a′) Keep the palette, fix contrast (prerequisite for every option)

- **Changes:**
  - `ThemeContext.tsx` tokens: `textMuted`, `green`, `orange`, `gold` for light; `textMuted` for dark; `BRAND_GRADIENT`.
  - The `HERO` opacity constants in 3 files.
- **Files:** about 4–5, plus updates to the snapshot tests `__tests__/ui/kitLook.test.tsx`, `kitIos`, `kitAndroid`, which lock web/iOS/Android looks.
- **Dark mode:** gradient and muted text change; everything else is already AA.
- **Screenshots:** redo all of them (the hero is on most).
- **Risk:** low. Darker teal hero reads slightly heavier, so check it on a device.

### (b) One brand colour + a different accent per mode (full switch)

- **What:** swap `primary`/`primaryDark`/`primaryLight`/`onPrimary` and the gradient when `currentMode === 'baby'`.
- **Pros:** strong "you're in baby mode" cue; echoes Glow's per-stage colour.
- **Cons:**
  - Brand dilution: the logo, splash and icon stay teal, so baby mode stops looking like Zamevi.
  - Every button, link, tab and switch changes, so two full palettes to keep AA in light and dark.
  - The new accent must avoid the six semantic tones. Green, orange, gold, plum, red and blue are taken, which leaves very little room.
  - Native controls (`@expo/ui` Switch, SegmentedControl, DatePicker) and `nativeDateColors.ts` must follow the mode too.
- **Build cost:**
  - `ThemeProvider` needs to read the current mode (it currently doesn't). That is a new dependency between `ThemeContext` and `PregnancyContext`/`BabyContext`.
  - About 10 kit/theme files, plus tests for both palettes × 2 themes × 3 platforms.
  - Shared screens (Community, Chat) must take the mode accent.
  - Medium-high risk of mismatched colours on screens shared across modes.
- **Screenshots:** a second set for baby mode.

### (c) Multi-colour: by feature or by trimester

- **By feature:** we already do this, *correctly scoped*: tinted icon tiles per category (visits green, symptoms orange …). Going further (coloured screen headers per feature) would:
  - fight the HIG/Material "sparingly" guidance;
  - make the app look busy;
  - break the "teal = you can act on it" rule.
- **By trimester:** a different hero colour per trimester (3 gradients plus a baby one).
  - It is a small delight and adds weekly variety, but it competes with the new fruit/baby picture as the hero's focus.
  - Each gradient needs its own white-text contrast check.
  - Trimester 3 is when anxiety peaks, so colour changes there should stay calm.
- **Build cost:** trimester heroes are about 2 files plus tests. Feature colours across screens would touch dozens of files (91 use the theme). High drift risk.
- **Screenshots:** trimester heroes vary per shot, so screenshots need care.
- **Not recommended** beyond what we have.

### (d) One brand everywhere, only the hero changes per mode ← **recommended**

- **What:**
  - Teal stays the brand and the only action colour in both modes (buttons, links, tabs, switches, logo).
  - The **hero gradient** (and the matching `HERO` tint) is deep teal in pregnancy and warm **clay** in baby. The clay is used **only on the hero** and the mode switcher, never on icon tiles, so it doesn't compete with orange/red semantic tones.
- **Pros:**
  - Clear mode cue on the screen you see most.
  - The brand stays intact.
  - Warm clay is gender-neutral, reads well in India, and stands apart from the pink/purple competitors.
  - Cheap.
- **Cons:**
  - Clay is in the same warm family as orange (symptoms) and red (contractions). Keep it to the large hero surface only; at that size it doesn't read as a status colour.
  - It adds a second gradient to keep in contrast.
- **Build cost:**
  - Add `BABY_GRADIENT` to `ThemeContext.tsx`.
  - Give `BrandGradient` a `variant="baby"` prop.
  - Use it in `app/baby/(tabs)/home.tsx`.
  - Optionally use it for the Profile mode switch chip.
  - About 3 files plus 1 test. **No change to `ThemeProvider` or mode plumbing.**
- **Dark mode:** both gradients are dark enough to sit on `#0B1011` without glare (the hero is a surface, not text).
- **Screenshots:** the baby screenshots change, done in the same pass as (a′).

---

## 5. Recommendation and checked values

**Do (a′) now** (contrast fixes, needed for v1 quality), **then (d)** (baby-mode hero) in the same screenshot pass. Skip (b) and (c).

### 5.1 Contrast fixes

| Token | Now | Proposed | Ratio (proposed) |
|---|---|---|---|
| L `textMuted` | `#8D989A` | **`#677274`** | 4.65 on card `#F6F8F8`, 4.96 on white ✅. On `surfaceSecondary` 4.40: use `textSecondary` there |
| D `textMuted` | `#6A7677` | **`#7F8B8C`** | 5.07 on surface ✅ (4.13 on `surfaceTertiary`: avoid small muted text there) |
| L `green` | `#2F8F5B` | **`#277A4D`** | 5.28 on white, 4.72 on tint ✅ |
| L `orange` | `#C7701F` | **`#A85A14`** | 5.08 on white, 4.52 on tint ✅ |
| L `gold` | `#A9831A` | **`#80620F`** | 5.72 on white, 5.15 on tint ✅ |
| L tinted button text | `primaryDark` on `primaryLight` 4.42 | Use `#1F737A` for text on `primaryLight`, or bold ≥ 14pt | 4.92 ✅ |
| `BRAND_GRADIENT` (hero) | `#52B5B9 → #3AA3A9 → #2D969C` | **`#237D83 → #1F737A → #1A6670`** | white text 4.85 / 5.54 / 6.61 ✅ |
| Hero secondary text | `soft` 86%, `faint` 62% white | **Solid white** for any text < 18pt. Show hierarchy with size/weight, not opacity. Keep opacity only for `line`/`fill` decoration | 4.85+ ✅ (86% white on the new start = 4.26 ❌, 62% fails) |

Notes:
- Keep `primary #3AA3A9` (exact logo teal) for the logo, splash, app icon and decorative fills. The darker hero gradient is "the logo teal in shadow", the same approach the README already uses for `primaryDark`.
- `BrandTile` (app-icon look) can keep the original bright gradient, because it holds no text. Splitting `BRAND_GRADIENT` into `BRAND_TILE_GRADIENT` (bright, unchanged) and `HERO_GRADIENT` (deep) keeps the app icon and splash identical.
- The semantic tone changes touch light mode only. Dark tones already pass.

### 5.2 Baby-mode hero (option d)

| Use | Light | Dark | Check |
|---|---|---|---|
| `BABY_GRADIENT` (hero only) | **`#B65A33 → #A94F2B → #974424`** | same | white text 4.67 / 5.47 / 6.63 ✅ |
| Baby mode chip / switch accent (if used) | `#A94F2B` text on `#FCF3EE` | `#F0A27A` on `#2B1A12` | 5.00 ✅ / 8.06 ✅ |
| (Avoid) 90% white on `#B65A33` | | | 4.09 ❌. Same rule: solid white for small text |

**Alternative if the user wants something softer:**
- A light peach hero `#F6C9A8 → #EFAE88` with dark ink `#3B1E10` (10.03 / 8.03 ✅) and secondary `#6B3A22` (4.92 ✅).
- It's gentler but glows on a dark-mode background, and the two modes' heroes would then work differently (white vs dark text). I'd keep the clay.

### 5.3 Rough sizing (for EM, not a build plan)

- (a′) about 5 files + snapshot test updates, 0.5–1 day incl. device check in light and dark on iOS and Android.
- (d) about 3 files + 1 test, about 0.5 day.
- Store screenshots: one refresh after both land.
- The user should see both heroes on a device before sign-off. Colour on a phone screen differs from a contrast table.

---

## 6. Gaps and caveats

- Competitor colours come from US App Store listings viewed 2026-12-19, not official brand guides. Only Flo's hex comes from a published source (Brandfetch).
- The Ovia Pregnancy & Baby US listing returned 404, so I used the Ovia Cycle & Pregnancy listing instead.
- No India-specific pregnancy apps were checked.
- The colour-psychology sources are mostly practitioner/design writing. The cultural notes on India are generalised and vary by region and community.
- The contrast ratios are computed, not measured on device, and opacity blends were computed against the gradient's lightest stop (worst case).
- Not checked: the Android outlined text field's resting border (WCAG 1.4.11 needs 3 : 1 for a field's only boundary).

## Sources

- Flo brand colour: [Brandfetch — Flo Health](https://brandfetch.com/flohealth.com); pregnancy mode: [Readymag — How Flo builds confidence and trust](https://blog.readymag.com/how-womens-health-app-flo-builds-confidence-and-trust-925d748f33df/), [Flo on the App Store](https://apps.apple.com/us/app/id1038369065)
- Ovia: [DesignRush — Ovia Pregnancy Tracker](https://www.designrush.com/best-designs/apps/ovia-pregnancy-tracker), [CU Boulder — Ovia apps](https://www.colorado.edu/today/2019/03/13/ovia-health-apps-give-growing-families-support-they-need), [Ovia Cycle & Pregnancy on the App Store](https://apps.apple.com/us/app/id570244389)
- What to Expect: [App Store](https://apps.apple.com/us/app/pregnancy-tracker-app-wte/id289560144)
- BabyCenter: [App Store](https://apps.apple.com/us/app/id386022579), [PR Newswire — app expanded through baby's first year](https://prnewswire.com/news-releases/babycenters-my-pregnancy-today-app-expanded-through-babys-first-year-300257310.html)
- The Bump: [App Store](https://apps.apple.com/us/app/id568940747)
- Pregnancy+: [App Store](https://apps.apple.com/us/app/id505864483)
- Glow: [Nurture on the App Store](https://apps.apple.com/us/app/id882398397), [Glow Baby on the App Store](https://apps.apple.com/us/app/id1077177456), [TechCrunch — Glow Baby launch](https://techcrunch.com/2016/02/25/glow-debuts-a-new-app-for-tracking-babys-milestones-plus-plans-for-premium-services/)
- Huckleberry: [App Store](https://apps.apple.com/us/app/id1169136078)
- Health colour psychology: [UXmatters — colour psychology for health and wellness apps](https://uxmatters.com/mt/archives/2024/07/leveraging-the-psychology-of-color-in-ux-design-for-health-and-wellness-apps.php), [99designs — healthcare logo colours](https://99designs.com/logo-design/psychology-of-color/healthcare), [Progress — healthcare colour palette](https://www.progress.com/blogs/using-color-psychology-healthcare-web-design), [Southampton — aesthetics and trust in digital health (PLOS Digital Health)](https://eprints.soton.ac.uk/490952/1/journal.pdig.0000274.pdf)
- Gender-neutral trends: [Ideal Home — Next nursery survey](https://idealhome.co.uk/news/next-reveals-most-popular-nursery-themes-237610), [Ideal Home — best nursery colours](https://idealhome.co.uk/news/the-best-colours-for-a-nursery-256048), [Dulux — unisex nursery ideas](https://www.dulux.co.uk/en/articles/unisex-nursery-ideas-parents-who-love-surprises)
- Cultural colour (India): [Adobe India — colour meaning in design](https://www.adobe.com/in/creativecloud/roc/blog/design/colour-meaning-design.html), [Uxcel — vivid colours in India](https://app.uxcel.com/lessons/cultural-differences-in-color-perception-986/vivid-colors-in-india-4226), [Figma — colour symbolism](https://www.figma.com/resource-library/color-symbolism/)
- Platform guidance: [Apple HIG — Color](https://developer.apple.com/design/human-interface-guidelines/color), [Material — colour usage](https://m2.material.io/design/color/color-usage.html), [Android — colour for mobile](https://developer.android.com/design/ui/mobile/guides/styles/color)
- WCAG: [W3C — Understanding SC 1.4.3 Contrast (Minimum)](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html), [SC 1.4.11 Non-text Contrast](https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html)
