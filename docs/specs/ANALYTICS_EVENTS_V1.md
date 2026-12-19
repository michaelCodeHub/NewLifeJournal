# Analytics events — v1

Owner: PM · 2026-12-08 · For: app developers
Status column: **exists** = already in code (checked on `fix/v1-qa-followups`), **change** = exists but needs a fix, **new** = to build.
Source of PRD names: PRD_v1.0.md §10.2.

## Rules (read first)

1. **Use the wrappers only:**
   - `trackEvent` / `trackScreen` from `services/monitoring/analytics.ts`
   - `logError` from `services/monitoring/errorLogger.ts`
   - `withNetworkTrace` (or a sibling trace helper) from `services/monitoring/networkTrace.ts`

   Never import Firebase Analytics, Crashlytics or Perf directly.
2. **Consent:**
   - Analytics events fire only with `consent.analytics`.
   - Crashlytics and Performance only with `consent.crashReports`.
   - The wrappers already enforce this. Don't bypass them.
3. **No health data, ever:**
   - No symptom types, severities, notes, weights, BP, kick or contraction counts and durations, week, trimester, due date or date of birth.
   - No free text of any kind (search queries, messages, error messages).
   - No user id, post id or baby id.
   - `week_bucket` / `trimester` are **not** in the allowlist and must not be added.
4. **Params allowlist.** Today it's `method, success, response_time_ms, screen, action, fatal, source`; anything else is dropped silently. This spec needs four additions, all bounded enums, none describing the body:

   | New param | Values |
   |---|---|
   | `mode` | `pregnancy` \| `baby` |
   | `plan` | `free` \| `plus` |
   | `item` | a fixed id: tool id, RevenueCat package id (`monthly` \| `annual`), etc. |
   | `error_code` | a code from a fixed list (Firebase Functions / Auth / RevenueCat), **never** the message |
   | `view` | `size` \| `baby` (week hero picture; added for the week hero spec) |

   Add them in `ALLOWED_PARAMS`, with a unit test.
5. **Prices and revenue:** RevenueCat is the source of truth. Don't send price, currency or revenue to Analytics.
6. **Names:** snake_case, verb in the past tense, ≤ 40 chars. Firebase reserved names (`purchase`, `screen_view`…) only via their proper API.

## 1. View

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `screen_view` | every route change (`trackScreen`, root layout) | screen = **route pattern** (e.g. `/comments/[postId]`), never the raw path | P0 | **done** (PR #2): sends the route pattern |
| `onboarding_started` | choose-mode screen shown | – | P0 | exists |
| `paywall_viewed` | paywall opens | source = entry point (`charts`, `birthplan`, `export`, `sharetimeline`, `community`, `ai_limit`, `bottom_bar`, `profile`, `tools`) | P0 | **done** (branch feat/analytics-p0-events) |
| `plus_preview_viewed` | a PremiumGate preview ("Sample") is shown to a Free user | source = feature id | P1 | new |
| `ai_consent_viewed` | the AI consent screen is shown | mode | P1 | new |

## 2. Click (taps and actions)

**Auth and onboarding**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `sign_up` | account created | method `email` \| `google` | P0 | **change**: email only today; add Google first sign-in |
| `login` | sign-in succeeds | method | P0 | exists |
| `logout` | sign out confirmed | – | P1 | exists |
| `password_reset_requested` | reset email requested | – | P1 | new |
| `account_deleted` | delete-account request succeeds (before sign-out) | success | P0 | **done** (branch feat/analytics-p0-events) |
| `onboarding_mode_selected` | mode chosen | source `pregnancy` \| `baby` | P0 | **change**: add `source` |
| `onboarding_completed` | first profile created | source | P0 | exists |

**Pregnancy mode**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `pregnancy_created` / `pregnancy_edited` | save | – | P0/P1 | exists |
| `visit_added` / `visit_edited` / `visit_deleted` | save / delete | – | P0 | exists |
| `symptom_logged` / `symptom_edited` / `symptom_deleted` | save / delete | – | P0 | exists |
| `milestone_added` / `milestone_edited` / `milestone_deleted` | save / delete | – | P1 | exists |
| `kick_counted` | **once per finished session** | – | P0 | **done** (PR #3): fires once, with `kick_session_completed` |
| `kick_session_completed` | kick session saved | – | P0 | exists |
| `contraction_timed` | **once per saved session** | – | P0 | **done** (PR #3): fires once, with `contraction_session_saved` |
| `contraction_session_saved` | session saved | – | P0 | exists |
| `week_selected`, `timeline_filtered` | timeline use | source; action = filter id | P1 | exists |
| `week_hero_view_changed` | the Size / Baby switch or chip on Home or the Week sheet (docs/specs/WEEK_HERO_BABY_AND_SIZE.md R15) | view = `size` \| `baby` | P1 | **done** (branch feat/week-hero-views) |
| `checklist_item_checked` | item ticked | – | P1 | new |
| `birth_plan_saved` | autosave after an edit (debounced, once per screen visit) | – | P1 | new |
| `pregnancy_completed`, `transition_completed` | "Baby has arrived" saved | – | P0 | exists |
| `pregnancy_reopened` | undo arrival | – | P0 | exists |

**Baby mode**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `baby_created` / `baby_deleted` | save / delete | – | P0 | exists |
| `feed_logged` / `diaper_logged` / `sleep_logged` | activity saved | – | P0 | exists |
| `baby_timer_started` | feed or sleep timer started | source `feed` \| `sleep` | P1 | new |
| `growth_logged` / `health_event_logged` | record saved | – | P1 | exists |

**Ask (AI)**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `ai_consent_given` | user agrees on the consent screen | mode | P0 | **done** (branch feat/analytics-p0-events) |
| `chat_message_sent` | reply finished or failed | success, response_time_ms, mode, error_code (on failure) | P0 | **change**: add `mode` and `error_code` |
| `suggested_prompt_tapped` | prompt chip tapped | mode | P1 | exists (add mode) |
| `chat_photo_attached` | photo added to a message | – | P1 | new |
| `chat_cleared` | chat cleared | – | P1 | exists |
| `ai_limit_reached` | server says the free/fair-use limit is hit | plan | P0 | **done** (branch feat/analytics-p0-events) |

**Plus funnel (RevenueCat)**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `plus_cta_tapped` | "See Plus" / upgrade button tapped | source | P0 | **done** (branch feat/analytics-p0-events) |
| `purchase_started` | package tapped, store sheet opening | item (`monthly` \| `annual`), source | P0 | **done** (branch feat/analytics-p0-events) |
| `purchase_completed` | RevenueCat confirms the entitlement | item, source | P0 | **done** (branch feat/analytics-p0-events) |
| `purchase_cancelled` | user closed the store sheet | item | P0 | **done** (branch feat/analytics-p0-events) |
| `restore_tapped` / `restore_completed` | restore purchases | success | P1 | new |

**Community**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `community_post_created` | post published | mode | P0 | **done** (branch feat/analytics-p0-events) |
| `community_comment_added` | comment sent | – | P0 | **done** (branch feat/analytics-p0-events) |
| `community_post_liked` | like (not unlike) | – | P1 | new |
| `community_post_reported` | report sent | – | P0 | **done** (branch feat/analytics-p0-events) |
| `community_user_blocked` | block confirmed | – | P1 | new |
| `community_searched` | search submitted | – (**never the query text**) | P1 | new |

**Export, share, settings**

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `data_exported` | PDF generated and share sheet opened | action `pdf` | P0 | exists |
| `timeline_shared` | share sent | action `text` \| `pdf` | P1 | exists |
| `reminders_enabled` | a reminder is turned on | item = reminder id | P1 | new |

## 3. Latency (Firebase Performance; needs `consent.crashReports`)

| Trace / metric | Measures | Attributes | Target (PRD §8.1) | P | Status |
|---|---|---|---|---|---|
| `_app_start` (automatic) | cold start | – | ≤ 2.5 s | P0 | exists (automatic once Perf is enabled) |
| `ai_chat_request` | whole AI round trip | outcome | – | P0 | exists |
| metric `first_token_ms` on `ai_chat_request` | time to first streamed token | – | ≤ 3 s | P0 | **done** (PR #8) |
| `chat_message_sent.response_time_ms` (analytics) | same round trip, for funnels | – | – | P0 | exists |
| `timeline_load` | timeline mount → first list rendered with data | mode, outcome | ≤ 1.5 s | P0 | **done** (PR #8) |
| `pdf_export` | tap Generate → share sheet | outcome | – | P1 | new |
| `community_feed_load` | open → first posts shown | outcome | – | P1 | new |
| `paywall_offerings_load` | paywall open → RevenueCat offerings shown | outcome | – | P1 | new |
| Network and slow/frozen frames (automatic) | Firestore/HTTP, rendering | – | 60 fps | P1 | exists (automatic) |

Trace attributes are limited to `mode` and `outcome` (`success` \| `error`). Same no-health rule.

## 4. Error (handled)

| Event | Fires when | Params | P | Status |
|---|---|---|---|---|
| `app_error` (analytics) + Crashlytics non-fatal | any `logError` / `logHandledException` | screen, action, fatal=false | P0 | exists (≈ 70 call sites). Keep error text out of analytics, as today |
| `purchase_failed` | RevenueCat error other than user-cancel | item, error_code | P0 | **done** (branch feat/analytics-p0-events) |
| `login_failed` | sign-in or sign-up error | method, error_code (e.g. `auth/wrong-password`) | P1 | new |
| `chat_message_sent` success=false | AI call failed | error_code (`resource-exhausted`, `unavailable`, `internal`…) | P0 | change (see Click) |
| `export_failed` | PDF generation or share failed | error_code | P1 | new |

## 5. Crash (Crashlytics; needs `consent.crashReports`)

| What | How | P | Status |
|---|---|---|---|
| Native crashes, iOS + Android ANRs | automatic | P0 | exists (when enabled) |
| JS uncaught exceptions | `firebaseInit` global handler → `logError(..., fatal)` | P0 | exists |
| Unhandled promise rejections | same | P0 | exists |
| React render errors | `ErrorBoundary` → `logError(..., true)` | P0 | exists |
| Breadcrumbs | `crashlytics().log('screen: <route pattern>')` on route change | P1 | new |
| Custom keys | `mode`, `plan`, app version only; **no user id**, no health values | P1 | new |

## Other fixes found while checking

- `setAnalyticsUserProperties` is never called. Set the user properties `mode` and `plan` on change (P1). No user id (anonymous by design).
- ~~`screen_view` must use route patterns (see View).~~ Done in PR #2; it was the only leak of ids.
- ~~Per-tap `kick_counted` / `contraction_timed` events: change to once per session.~~ Done in PR #3.

## QA acceptance

1. Nothing is sent with consent off. Check with Firebase DebugView on a dev build.
2. Every event in this list appears in DebugView with only allowlisted params.
3. Unit test: `cleanParams` drops unknown keys, and the 4 new keys pass.
4. The `screen_view` path contains no ids.
5. Crash/perf data only appears with crash reports on.
