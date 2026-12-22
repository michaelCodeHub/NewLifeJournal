# Zamevi UI kit

Direction: **Linear × Plum**. Calm, precise, quiet, compact (14px body, 40px inputs, 38px buttons — see `CONTROL` tokens). Cool near-white canvas, white
surfaces separated by hairline borders (not heavy shadows), Inter on a strict
type scale, soft tinted icon tiles for categories, brand teal used sparingly for
what you can act on. Every screen must work in light **and** dark.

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
| Screen scaffold | `<Screen header={{ title, right }}>` for tabs (a fixed 64px block, identical on every tab so nothing jumps: bold 26px title, optional `eyebrow` line above it, and plain `<HeaderAction>` icons on the right), `header={{ variant: 'bar', title }}` for pushed screens (adds back button). `scroll={false}` when you render your own list; `footer` for a pinned bar. |
| Group of settings/rows | `<Card padded={false}>` + `<ListRow icon title subtitle value right onPress last />`. Icons are plain; add `tile tone="…"` only on rows that name a kind of entry the user logs, in that kind's colour everywhere (pregnancy `ENTRY_TONE`, baby `BABY_LOOK`). Screen readers hear "title, value, subtitle"; pass `accessibilityLabel` only to say something different. |
| A button at the end of a pressable row (e.g. Delete) | `<ListRow onPress action={<IconButton … />} />`: never put a button in `right` on a pressable row; `action` keeps it beside the row's button, not inside it |
| Section label | `<SectionHeader title="..." action="See all" onAction={...} />` |
| Category marker | `<IconTile name="..." tone="teal|green|orange|red|gold|plum|blue|neutral" />` |
| Status | `<Pill label tone icon />` |
| Actions | `<Button title variant="primary|secondary|ghost|danger|tinted" size="lg|md|sm" icon loading fullWidth />` |
| Inputs | `TextField`, `SelectMenu` (or `SelectField` + `OptionSheet`), `DateField`, `Chip`, `SegmentedControl`, `Switch` |
| Pick one of a few | `<SelectMenu label title options value onSelect />` — native menu for ≤ 10 simple options, sheet otherwise. Use `OptionSheet` directly only when the list opens from code (no field), e.g. a step in a flow. |
| On/off setting | `<ListRow title right={<Switch value onValueChange accessibilityLabel={title} />} chevron={false} />` — never react-native's `Switch` directly |
| Empty | `<EmptyState icon title body action />` (inside a `Card`) |
| Loading content | `<Skeleton width height />` |
| Progress | `<ProgressBar value={0..1} tone />` |

## Platform look: Human Interface Guidelines on iOS, Material 3 on Android

Each platform gets its own look, in our colours and Inter; web keeps the kit's original look.

- `kit()` (context/ThemeContext.tsx) returns `KIT_IOS` on iOS, `KIT_ANDROID` on Android and `KIT_DEFAULT` on web. It reads
  `Platform.OS` at render time. Components take shapes, sizes and press behaviour from it — never
  `Platform.OS === 'ios' | 'android'` styling in screens.
- **One form height on iOS and Android:** text fields, pickers (SelectField, SelectMenu, DateField) and large buttons
  are all 48 (`CONTROL_FORM_HEIGHT`), fields with 12pt corners, so a form's fields and its main button line up.
  `__tests__/unit/kitTokens.test.ts` enforces field height = large button height.
- **iOS** (Apple Human Interface Guidelines): 44pt minimum touch targets; 48 / 44 / 34pt buttons with a 17pt semibold
  large label; continuous (squircle) corners on buttons, cards, fields, sheets and banners (`cornerCurveStyle()`);
  filled text fields and pickers (grey fill, outline only when focused or in error); 44pt table rows (60pt with a subtitle)
  that grey out while pressed; bordered / plain buttons in the tint colour; presses dim instead of shrinking; a 44pt
  bar with the title centred on pushed screens; a 49pt tab bar; toasts as banners from the top. Tab roots built with
  `<Screen>` (scrolling) collapse their large title into a small centred title with a hairline as you scroll.
  Stacks allow swipe-back from anywhere on the screen (`backGesture()` in constants/navigation.ts), and
  pull-to-refresh gives a light haptic.
- **Android** (Material 3): pill buttons (`labelLarge`; 48 / 40 / 32dp), outlined fields with a 2dp focus outline,
  hint and errors as supporting text under the field, 56 / 72dp list rows, 12dp outlined cards, 28dp sheet
  corners, a compact pill toast, a 64dp top app bar with a left-aligned `titleLarge` title and arrow back,
  and an 80dp navigation bar with an active indicator. Tonal surfaces instead of shadows. Presses scale + dim (no
  ripple — the ripple path still exists for later).
- `KIT_DEFAULT` (web) must not change by accident: `__tests__/ui/kitLook.test.tsx` locks the web look (flattened
  styles, light and dark, rendered as web). `__tests__/ui/kitIos.test.tsx` checks the iOS values and
  `__tests__/ui/kitAndroid.test.tsx` the Material 3 ones.
- Not yet on iOS: translucent (blurred) tab and navigation bars. Content would have to scroll under the bars on every
  screen first; do that once the iOS look has been checked on a device.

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
| `SegmentedControl` | SwiftUI segmented `Picker` (system look) | Material 3 segmented buttons | custom (original) control |
| `DateField` | SwiftUI graphical `DatePicker` in the sheet, Done commits | Material 3 `DatePickerDialog` | custom calendar sheet |
| `DateTimeField` | SwiftUI graphical date + time picker in the sheet (quick chips kept) | sheet with quick chips + Date / Time rows opening Material 3 date and time dialogs | custom sheet (calendar + steppers) |
| `SelectMenu` (≤ 10 options, no descriptions) | SwiftUI `Menu` anchored to the field, checkmark on the selected option | Material 3 `DropdownMenu` under the field, selected item highlighted | field + `OptionSheet` |
| `SelectMenu` (longer or rich lists) | field + `OptionSheet` | field + `OptionSheet` | field + `OptionSheet` |
| Everything else (`Sheet`, `OptionSheet`, `SelectField`, `Button`, `Chip`, …) | custom | custom | custom |

Rules for native controls:

- **One file per platform:** `Name.ios.tsx`, `Name.android.tsx`, and `Name.tsx` for web. Metro picks the
  file per platform; `Name.tsx` is the web fallback and must stay a plain React Native implementation,
  because `@expo/ui`'s SwiftUI and Compose views don't render on web. Shared props live in
  `Name.types.ts` so the three can't drift.
- **Theme:** colours come from tokens, never hex. Filled/selected states use `primaryDark` with `onPrimary`
  (white on the brand `primary` teal is only 3:1). iOS's segmented control stays system-coloured because
  iOS can't recolour the selected label.
- **Light/dark:** wrap in `<Host colorScheme={resolvedTheme}>` (from `useTheme()`) so the control follows
  the app's ThemeMode, not just the phone setting.
- **Fonts:** native controls use the system font, not Inter. That's intended.
- **Menus:** native menus open only from their own trigger (iOS `Menu` can't be opened from code), so
  `OptionSheet` lists that open programmatically stay sheets. `SelectMenu` decides native vs sheet with
  `canUseNativeMenu` (≤ 10 options, no descriptions). Native menus show text only: option icons are not
  drawn (SF Symbols / drawables vs our Ionicons); the fallback sheet still shows them.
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

Semantic tones: visits = green, symptoms = orange, milestones = gold, kicks = plum, contractions = red, AI = teal.

Routes: tab screens live under `/(pregnancy)/(tabs)/{home,timeline,chat,tools,profile}`; everything else is
`/(pregnancy)/<name>` and is pushed on a native stack.

## Brand

Official artwork lives in `/BloomAndBump` (source) and `assets/brand/` (what the app bundles).
Never redraw the logo — use the components:

| Component | Use |
|---|---|
| `<BrandLogo height />` | Mark + the name "Zamevi" in the kit's title type (login, footers). Teal on light, white on dark. |
| `<BrandMark height />` | Silhouette only. |
| `<BrandTile size />` | App-icon look: white mark on the brand gradient (Home header, splash route, onboarding). |
| `<BrandGradient />` | Hero surfaces (Home week card, Login): deep teal `HERO_GRADIENT`; `variant="baby"` is the clay `BABY_GRADIENT` for baby-mode Home only. Text on it is **solid white** (`HERO_INK.ink`, no opacity); pills behind text use `HERO_INK.pill` (a dark tint). The bright `BRAND_GRADIENT` is only for `BrandTile` and other text-free brand marks. |

Brand teal is `#3AA3A9` (exact logo colour, token `primary`). Buttons and links use `primaryDark`
(`#1F737A`), the same hue deepened so white text on it, and it on `primaryLight` (tinted buttons, teal pills), pass WCAG AA.

## Icons

One set only: **Ionicons** (`@expo/vector-icons`, Expo's built-in). Always render icons through
`<Icon name="..." />` from `components/ui/Icon` — never import Ionicons directly.

- Line style everywhere (`name="medkit-outline"`), Linear-style: never filled, not even the selected tab (selection = colour).
- Header buttons: `<HeaderAction>` — plain 20px icon, muted colour, soft square only while pressed. No circles or fills.
- Four sizes only: **16** (inline), **18** (Android button icons — Material 3), **20** (rows, buttons), **22** (tab bar,
  top bar). Other values snap to these (19 → 20).
- One icon per feature, defined in the registry in `Icon.tsx` (e.g. visits = medkit, symptoms = thermometer,
  kicks = footsteps, contractions = timer). Add new ones there, don't pick ad hoc in screens.
