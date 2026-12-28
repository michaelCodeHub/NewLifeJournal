# Zamevi UI kit

Direction: **soft hills, one ring**. A warm near-white canvas with pastel hills at the top, white
rounded cards with a soft lift, Outfit (light + semibold pairs in titles), ink pill buttons, our own
line icons on pastel tiles, and brand rose used sparingly: the week ring, the selected tab, links.
Sizes come from the `CONTROL` tokens. Every screen must work in light **and** dark.

Reference screens (copy their structure):
`app/(pregnancy)/(tabs)/home.tsx`, `timeline.tsx`, `tools.tsx`, `profile.tsx`,
`app/(pregnancy)/visits.tsx`, `symptoms.tsx`, `app/(auth)/login.tsx`.

## Hard rules

1. **No hex colors in screens.** Use `useTheme().colors.*` or a component's `color`/`tone` prop.
2. **No raw `<Text>` from react-native.** Use `Text` from `components/ui` with a `variant`
   (`display, title1, title2, headline, body, bodyMedium, callout, calloutMedium, footnote, caption, overline, number`)
   and a `color` token. No ad-hoc `fontSize`/`fontWeight`.
3. **No `TouchableOpacity`.** Use `PressableScale`, `Button`, `IconButton`, `Card onPress`, `ListRow onPress`.
4. **No hand-rolled modals/pickers.** Use `Sheet`, `OptionSheet`, `ConfirmSheet`. Never `Alert.alert`
   (it is a no-op on web) — use `ConfirmSheet` for confirmation and `useToast().show(msg, 'success'|'error')` for feedback.
5. **Styles are built once per theme:** `const styles = useThemedStyles(makeStyles)` with
   `const makeStyles = ({ colors }: Theme) => StyleSheet.create({...})` outside the component.
6. **Spacing/radius from tokens:** `SPACE.{xs,sm,md,lg,xl,xxl,xxxl}`, `RADIUS.{sm,md,lg,xl,pill}`, `GUTTER` (20).
7. **Every hook above every early return.** Loading/empty states via `<ScreenState loading />` or `<ScreenState title body icon action />`.
8. **Lists:** use `FlatList`/`SectionList` for anything that can grow; never a `FlatList` inside a
   `ScrollView`. Memoize row components (`memo`) and handlers (`useCallback`), derive data with `useMemo`.
9. **Images:** `Image` from `expo-image` with `contentFit` and `transition={200}`.
10. **Icon-only buttons need `accessibilityLabel`.** `IconButton` requires it.
11. **Haptics:** `PressableScale` already does a light tap. Use `haptics.medium()` from `lib/haptics` for meaningful
    events (kick counted, contraction start/stop, item checked).
12. **Timers:** compute elapsed time from a stored start timestamp (`Date.now() - startedAt`), never `setInterval(prev + 1)`.

## Building blocks

| Need | Use |
|---|---|
| Screen scaffold | `<Screen header={{ title, right }}>` for tabs (a fixed block of `TAB_HEADER_HEIGHT`, identical on every tab so nothing jumps: a large title, optional light `lead` before it ("Hello, **Maya**"), and round `<HeaderAction>` buttons plus `<ProfileButton />` on the right), `header={{ variant: 'bar', title }}` for pushed screens (adds back button). `scroll={false}` when you render your own list; `footer` for a pinned bar; `hills={{ tone, height }}` for the pastel hills behind the top. Tab screens with their own list pad it with `useTabBarClearance()`: the bottom bar floats over the page. |
| Grids of tools and choices | `<TileGrid columns>` with `ToolTile` (white, icon + name), `FeatureTile` (large pastel), `PastelTile` (add sheet) or `StatTile` (a number) |
| Rings | `<WeekRing week size>` (40 weeks), `<DashRing tones size>` (counted steps, e.g. 10 kicks), `<ProgressRing value tone size>` |
| A pastel card with one action | `<NotchCard tone icon eyebrow title action onPress />` |
| A fact in a row | `<ValueRow icon tone label value />` |
| Group of settings/rows | `<Card padded={false}>` + `<ListRow icon title subtitle value right onPress last />`. Icons are plain; add `tile tone="…"` only on rows that name a kind of entry the user logs, in that kind's colour everywhere (pregnancy `ENTRY_TONE`, baby `BABY_LOOK`). Screen readers hear "title, value, subtitle"; pass `accessibilityLabel` only to say something different. |
| A button at the end of a pressable row (e.g. Delete) | `<ListRow onPress action={<IconButton … />} />`: never put a button in `right` on a pressable row; `action` keeps it beside the row's button, not inside it |
| Section label | `<SectionHeader title="..." action="See all" onAction={...} />` |
| Category marker | `<IconTile name="..." tone="rose|green|orange|red|gold|plum|blue|neutral" />` |
| Status | `<Pill label tone icon />` |
| Actions | `<Button title variant="primary|secondary|ghost|danger|tinted" size="lg|md|sm" icon loading fullWidth />` |
| Inputs | `TextField`, `SelectMenu` (or `SelectField` + `OptionSheet`), `DateField`, `Chip`, `SegmentedControl`, `Switch` |
| Pick one of a few | `<SelectMenu label title options value onSelect />` — native menu for ≤ 10 simple options, sheet otherwise. Use `OptionSheet` directly only when the list opens from code (no field), e.g. a step in a flow. |
| On/off setting | `<ListRow title right={<Switch value onValueChange accessibilityLabel={title} />} chevron={false} />` — never react-native's `Switch` directly |
| Empty | `<EmptyState icon title body action />` (inside a `Card`) |
| Loading content | `<Skeleton width height />` |
| Progress | `<ProgressBar value={0..1} tone />` |

## Platform look: one design, each platform's habits

Shapes, colours and type are the same everywhere; only behaviour people expect from their phone differs.

- `kit()` (context/ThemeContext.tsx) returns `KIT_IOS` on iOS, `KIT_ANDROID` on Android and `KIT_DEFAULT` on web. It reads
  `Platform.OS` at render time. Components take shapes, sizes and press behaviour from it — never
  `Platform.OS === 'ios' | 'android'` styling in screens.
- **All platforms:** pill buttons (56 / 48 / 38), 54 fields with 18 corners, 26 card corners, 36 sheet corners, 60 rows
  (68 with a subtitle), a 60 bar with a centred title and an arrow back, and the floating ink bottom bar
  (`components/TabBar.tsx`: Home, two slots, Ask, Tools, and the round plus). Touch targets are at least 44 (48 on Android).
- **iOS:** continuous (squircle) corners (`cornerCurveStyle()`), presses dim instead of shrinking and rows grey out,
  toasts come from the top, large titles collapse into a small centred one as you scroll, swipe-back from anywhere
  (`backGesture()` in constants/navigation.ts), and a light haptic on pull-to-refresh.
- **Android:** presses scale + dim (no ripple), a 2dp outline on the focused field, hints and errors as supporting text
  under the field, tinted elevation shadows, toasts at the bottom.
- `KIT_DEFAULT` (web) must not change by accident: `__tests__/ui/kitLook.test.tsx` locks the web look (flattened
  styles, light and dark, rendered as web). `__tests__/ui/kitIos.test.tsx` checks the iOS values and
  `__tests__/ui/kitAndroid.test.tsx` the Android ones.
- Keyboard in sheets (Android): the app is edge-to-edge, so `Sheet` pads for the keyboard itself and lets the
  sheet and its body shrink; the body scrolls to the focused field. Keep `scroll` on (the default) for any sheet
  with text fields.
- Showcase: `zamevi://dev-controls` → "Kit components".

## Native vs custom controls

Some kit controls render real platform controls through `@expo/ui` (SwiftUI on iOS, Jetpack Compose
Material 3 on Android). Screens never import `@expo/ui` — they use the kit component, whose public props
are the same on every platform.

| Control | iOS | Android | Web |
|---|---|---|---|
| `Switch` | SwiftUI `Toggle` (switch style) | Material 3 `Switch` | react-native `Switch` |
| `DateField` | SwiftUI graphical `DatePicker` in the sheet, Done commits | Material 3 `DatePickerDialog` | custom calendar sheet |
| `DateTimeField` | SwiftUI graphical date + time picker in the sheet (quick chips kept) | sheet with quick chips + Date / Time rows opening Material 3 date and time dialogs | custom sheet (calendar + steppers) |
| `SelectMenu` (≤ 10 options, no descriptions) | SwiftUI `Menu` anchored to the field, checkmark on the selected option | Material 3 `DropdownMenu` under the field, selected item highlighted | field + `OptionSheet` |
| `SelectMenu` (longer or rich lists) | field + `OptionSheet` | field + `OptionSheet` | field + `OptionSheet` |
| Everything else (`Sheet`, `OptionSheet`, `SelectField`, `SegmentedControl`, `Button`, `Chip`, …) | custom | custom | custom |

Rules for native controls:

- **One file per platform:** `Name.ios.tsx`, `Name.android.tsx`, and `Name.tsx` for web. Metro picks the
  file per platform; `Name.tsx` is the web fallback and must stay a plain React Native implementation,
  because `@expo/ui`'s SwiftUI and Compose views don't render on web. Shared props live in
  `Name.types.ts` so the three can't drift.
- **Theme:** colours come from tokens, never hex. Selected states use `action` with `onAction` (ink), switches `switchOn`.
- **Light/dark:** wrap in `<Host colorScheme={resolvedTheme}>` (from `useTheme()`) so the control follows
  the app's ThemeMode, not just the phone setting.
- **Fonts:** native controls use the system font, not Outfit. That's intended.
- **Menus:** native menus open only from their own trigger (iOS `Menu` can't be opened from code), so
  `OptionSheet` lists that open programmatically stay sheets. `SelectMenu` decides native vs sheet with
  `canUseNativeMenu` (≤ 10 options, no descriptions). Native menus show text only: option icons are not
  drawn (SF Symbols / drawables vs our own icons); the fallback sheet still shows them.
- **Dates:** go through `components/ui/dateValue.ts`. `DateField` stores the local day at local noon and
  compares min/max by local day; `DateTimeField` keeps the exact instant and clamps to the exact min/max.
  Android's Material 3 date picker works in UTC days: always convert with `toComposeDay` /
  `fromComposeDay`, never pass or read a raw `Date`. The clock follows the device 12/24-hour setting
  (`expo-localization` on Android). `__tests__/unit/dateValue.test.ts` runs each timezone in its own
  Node process (TZ can't change inside Jest).
- **iOS minimum is 16.4.** Check a SwiftUI API's availability in `node_modules/@expo/ui/ios` before using
  it; fall back to the custom control (runtime check) for anything newer.
- **Tests:** `@expo/ui` is mocked in `jest.setup.js` (native views become `ExpoUI.<Name>` host
  elements). Jest resolves the `.ios.tsx` file; require the `.android.tsx` / `.tsx` files explicitly to
  test them (see `__tests__/ui/Switch.test.tsx`).
- **Device check:** open `zamevi://dev-controls` on a dev build (`app/dev-controls.tsx`, dev only).

Semantic tones: visits = blue, symptoms = orange, milestones = gold, kicks = rose, contractions = plum (red only for the 5-1-1 alert), AI = rose.

Routes: tab screens live under `/(pregnancy)/(tabs)/{home,timeline,chat,tools,profile}`; everything else is
`/(pregnancy)/<name>` and is pushed on a native stack.

## Brand

The logo is drawn in code from `brandPaths.ts` (vector): the Z is one line that grows into the letters, with a
heart in its cradle. Never redraw it, use the components:

| Component | Use |
|---|---|
| `<BrandLogo height />` | The whole logo (Get started, footers). Read out as "Zamevi". |
| `<BrandMark height />` | The Z with the heart. |
| `<BrandTile size />` | App-icon look (splash route, onboarding). |

`tone` picks the colours for light, dark or a coloured surface; `auto` follows the theme. The app icon, splash and
favicon files in `assets/` come from the same drawing.

Brand rose is `#F4587F` (token `primary`), for shapes and the selected tab. Text and links use `primaryDark`, the same
hue deepened to pass WCAG AA; filled buttons are ink (`action` / `onAction`). `__tests__/unit/colorContrast.test.ts` checks the pairs.

Illustrations: hand-drawn webp files, listed in `constants/illustrations.ts`; the 40 weekly baby pictures are in
`constants/pregnancyGrowthImages.ts`. They have transparent backgrounds, so they work on any tone and in dark mode.

## Icons

One set only: **our own line drawings** (`iconPaths.ts`). Always render icons through `<Icon name="..." />` from
`components/ui/Icon`; never import an icon font.

- Line style everywhere, never filled, not even the selected tab (selection = colour).
- Header buttons: `<HeaderAction>`, round on tabs and softly square on pushed screens.
- Sizes: **16** (inline), **18** (button icons), **20** (rows), **22** (top bar), **28** (large tiles). Other values snap to these (19 → 20).
- One icon per feature, defined in the registry in `Icon.tsx` (e.g. visits = medkit, symptoms = thermometer,
  kicks = footsteps, contractions = timer). Add new ones there, don't pick ad hoc in screens.
