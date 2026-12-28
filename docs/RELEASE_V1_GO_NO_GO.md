# v1.0 go / no-go tracker

Owner: Release Manager (RM). Last updated: 2026-12-13.
Release candidate: `origin/dev` @ `9b6794b`, app version 1.0.0. EAS bumps the build number for production builds.

**Verdict: NO-GO.** The code is ready. The backend, the builds, device QA, the legal pages and store setup are not. The launch also waits for the Zamevi rename (section 1A).

Status key: ✅ done · 🟡 in progress or partial · ⛔ blocked on someone · ⬜ not started

Owners:
- **You**: the user.
- **Client**: the app's owner.
- **Dev / QA**: the Dev and QA sessions, coordinated through the EM session.

---

## 1. Code readiness

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 1.1 | Every v1 QA fix merged into `dev` | Dev | ✅ | Merged into `dev` through PR #1 (9b6794b). Includes F-01…F-22 except the post-v1 items |
| 1.2 | CI green on the release candidate | — | ✅ | GitHub Actions run 48217888063 (tsc, Jest, rules) passed on 9b6794b |
| 1.3 | Type check, Jest and rules tests pass locally | Dev | ✅ | tsc clean (app + functions); Jest 85 suites / 756 tests; rules 55 |
| 1.4 | Post-v1 items agreed as deferred | PM | ✅ | F-04, F-10, F-11, F-12, F-15, F-16, BP server rule, relink on re-arrival (see the PM's list) |
| 1.5 | Open nits triaged, v1 or later | You | ⛔ | Undecided: Solids form units, Free/Plus context on paywall cells, calendar day labels, second-pregnancy name prefill, RN-web aria-selected, read-only rows taking 2 VoiceOver stops |
| 1.6 | App name for v1 decided | You | ✅ | **"Zamevi"**, said za-MEH-vee (your decision, 2026-12-09; replaces Littlewell, chosen 2026-12-08). It won't ship as "Bloom & Bump". See section 1A |
| 1.7 | **Explicit health-data consent during onboarding**: a one-time screen or checkbox before create-pregnancy / create-baby, linking the Privacy Policy and the Consumer Health Data Privacy Policy, stored with a timestamp | Dev (via EM) | ⬜ | **Launch blocker for US users** (Washington My Health My Data Act needs an affirmative opt-in; PIPEDA and Quebec expect express consent for health data). Today there is only "By continuing you agree to…" on the login screen (`app/(auth)/login.tsx`). Raised by Legal and tax 2026-12-21; routed to PM/EM |
| 1.8 | Community `reports` deleted after 2 years | Dev (via EM) | ⬜ | Not a launch blocker. The top-level `reports` collection isn't removed with the account (`functions/src/deleteUserData.ts`) and nothing deletes old reports. A scheduled function, or a documented manual clean-up. Matches 2.4 |
| 1.9 | In-app link to the Consumer Health Data Privacy Policy (`/health-data`) next to the privacy link in Profile | Dev (via EM) | ⬜ | Optional. `constants/legal.ts` only has privacy and terms |

## 1A. Zamevi rename (blocks the launch)

S&O's preliminary screen on 2026-12-09 found nothing blocking. That screen covered:
- the .com, .app and .co domains, all free
- the App Store and Google Play
- the USPTO trademark register (exact match)
- Companies House
- WIPO's fuzzy search; the nearest hits are Zamehi (EU, class 21), ZAMERI (VN, 42) and ZAMELI (VN 35 / BR 21)

It is not legal clearance.

App IDs changed to `com.zamevi.app` (iOS and Android) with URL scheme `zamevi`; the Expo slug (`newlifejournal`) and the Firebase project stay as they are.

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 1A.1 | "Zamevi" cleared: trademarks in Canada, the UK, EU, India and US, the company name and the language checks | You | 🟡 | Interim (2026-12-13): Corporations Canada's preliminary name search in the incorporation filing found no identical name and no "Zamevi" trademark in Canada. Nearest names: AMEVI ENTERPRISES INC. (active, Ontario and federal; the main risk), GESTION KAMEVI INC. (Quebec, 2026), AMEVIE INC. (Ontario, 2016), JAMIVE LTD. (Ontario and federal, 2025), Amévi (Quebec, previous name). The examiner still has to decide. Still open: a full CIPO (Canada) trademark search; a UKIPO search and an IP India search (both have CAPTCHAs, so you run them); the India MCA company search (needs a login); TMview for EU/UK/IN; a Hindi and an Arabic speaker hearing it read aloud. Searches and a trademark filing can be done without a lawyer (decided 2026-12-21); a lawyer review stays optional. The IP assignment for the app's code is tracked in 1A.9 |
| 1A.2 | Company registered: Zamevi Inc. (federal), with "Northern Technology Studio" as an Ontario business name for the web studio | You | 🟡 | **Incorporated 2026-12-13: Zamevi Inc., corporation number 1844250-9** (CBCA; certificate, articles, initial ISC register and information sheet received). Articles: unlimited common shares, share and securities transfer restrictions, 1–10 directors, no business restrictions, registered office in Oshawa, Ontario. The owner is sole director, incorporator and 100% individual with significant control. **Ontario extra-provincial registration and initial return sent 2026-12-14**; the Ontario Corporation Number comes by email once approved. Annual return to Corporations Canada every year between Dec 13 and Feb 11, starting 2027. Keep the corporation key (on the information sheet) private: it works as a password. **CRA Business Number 733337778** (corporate income tax account 733337778RC0001), shown on the federal corporation search 2026-12-20; status Active. GST/HST (RT) not registered: the accountant decides (2.10). Zamevi Inc. added to the owner's CRA My Business Account with full access, RC0001 visible (2026-12-20). **Business bank account applied for 2026-12-21** (Wealthsimple Business Chequing, no monthly fee; review up to 5 business days). It receives the Apple and Google payouts (2.7, 2.8). Still to do: the Ontario Corporation Number, register "Northern Technology Studio" as an Ontario business name, the bank account approved, the accountant choosing the first fiscal year-end (the first T2 is due 6 months after it), and the minute book (by-laws, share issue, registers) |
| 1A.3 | zamevi.com, zamevi.app and zamevi.co bought; Instagram/TikTok/X handles claimed | You | 🟡 | **zamevi.com bought at Namecheap (2026-12-09).** Still to do: .app and .co, and the handles. Account security done: auto-renew and WithheldForPrivacy on (2026-12-11), Domain Lock on for zamevi.com and two-factor sign-in (authenticator app) on for the Namecheap account (checked 2026-12-13). Move the domain to the company once Zamevi Inc. exists. The handles weren't checked (that needs a login) |
| 1A.4 | Support email on the new domain | You | ✅ | support@, privacy@ and hello@zamevi.com forward to the owner's Gmail through Namecheap's free email forwarding (2026-12-11); Namecheap set SPF. The owner confirmed it works with a test email (2026-12-13). hello@zamevi.com is the company's official email with Corporations Canada. Use support@zamevi.com for `EXPO_PUBLIC_SUPPORT_EMAIL` and the store listings, and privacy@zamevi.com in the privacy policy (2.1). Not set up yet: sending as @zamevi.com (Gmail "Send mail as" over SMTP) |
| 1A.5 | In-app rename to Zamevi: display name, copy, PDF report name, tests (about 79 hits in 51 files) | Dev (via EM) | ⬜ | Can start now. It ships only once 1A.1 has cleared. Done when nothing user-facing still says "Bloom & Bump", and tsc, Jest and rules pass |
| 1A.6 | New app icon and splash, if the brand changes | Client / You | ⬜ | |
| 1A.7 | QA retest of the renamed screens, the export, the paywall and the legal links | QA | ⬜ | After 1A.5 |
| 1A.8 | Name available in App Store Connect and Play Console | You | ⬜ | Reserve it when you create the app record. App Store names must be unique |
| 1A.9 | IP assignment: Acadyn Tech (and any individual developers who aren't its employees) assign the code, designs and docs they produced to Zamevi Inc. (the Assignee, once incorporated); then a short assignment from the owner personally to the company | You + lawyer | 🟡 | **A draft assignment exists; Acadyn Tech will sign it through DocuSign before the launch.** **No contract exists with Acadyn Tech (owner confirmed 2026-12-13)**, so Acadyn Tech likely still owns copyright in the code it wrote. Needed: a confirmatory assignment of all past work, signed by Acadyn Tech and any freelance developers, with the consideration stated. It's dated when signed and states that it covers the earlier work (don't backdate the signature). Keep the payment records (invoices, transfers) as supporting evidence. Get it signed before the launch. It must be in writing and signed, and say it is worldwide and for the full term of copyright: under India's Copyright Act s.19, an assignment that doesn't state these defaults to 5 years and India only. A lawyer should draft or check it (a free Law Society referral consult is planned; also ask there about §2258A's reach over a foreign provider, see 2.14). Signing waits on 1A.2 for the company to exist |

## 2. Legal, tax and store business setup

Rows 2.6–2.15 are business, tax and legal checks. You decided on 2026-12-21 to do them without a lawyer, using official guidance and reputable templates; a lawyer review is optional everywhere except possibly 1A.9 (to revisit). The accountant still covers 2.10. This list is not legal or tax advice.

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 2.1 | Legal pages filled (from reputable templates, matching what the app actually does; lawyer review optional) | Client | 🟡 | **Written in-house 2026-12-21** by Legal and tax, uncommitted on branch `docs/legal-pages-2-1` (from `dev` c301ae3): privacy, terms, delete-account, index, and a new Consumer Health Data Privacy Policy (`health-data.html`). They name Zamevi Inc., Oshawa, Ontario (city only), privacy@zamevi.com (Privacy Officer) and support@zamevi.com. Cover PIPEDA and Quebec Law 25, storage in the US (Firebase nam5), Anthropic as AI provider, US consumer health data laws (Washington, Nevada, Connecticut), 18+, an "as is" disclaimer, a liability cap with consumer carve-outs, and Ontario law. `check-placeholders.js` lists only `[EFFECTIVE DATE]`, set on the day the pages are published. Next: merge, set the date, deploy (3.7) |
| 2.2 | Minimum age: 16 or 18 | Client | ✅ | **18** (your decision, 2026-12-21). In the terms; feeds the age rating in 7.2 |
| 2.3 | AI provider, and whether it keeps or trains on data | Client | 🟡 | The legal pages name **Anthropic** (the app's default, `claude-sonnet-5-5` in `functions/src/aiChat.ts`): no training on the data, kept at most 30 days, per Anthropic's API data-retention docs. **Not decided yet (2026-12-21).** If a different provider is chosen, update the AI sections of privacy.html and health-data.html (retention, training, storage location) and `AI_MODEL`. Mark ✅ once the provider for launch is confirmed |
| 2.4 | How long moderation reports are kept | Client | ✅ | **Up to 2 years** (your decision, 2026-12-21). In the legal pages; the deletion job is 1.8 |
| 2.5 | iPad support | Client | ✅ | Decided 2026-12-15: iPhone-only for v1. `ios.supportsTablet` is `false`, so no iPad screenshots and no iPad QA. iPads can still install it and run it in iPhone compatibility mode |
| 2.6 | Developer accounts belong to the company, not a person: Apple Developer Program enrolled as an organisation (needs a D-U-N-S number), Play Console as an organisation account | Client | 🟡 | **D-U-N-S requested 2026-12-15** for Zamevi Inc. through Apple's free lookup form (no existing record; sent to Dun & Bradstreet). Expect it in about 5 business days, up to about 2 weeks; Apple sees it up to 2 business days later. Answer any D&B verification call or email (hello@zamevi.com). Use the same number for Apple and Google Play. Waits on 1A.2. The accounts and the D-U-N-S number are in the name of Zamevi Inc. The legal entity is the seller name the stores show. Moving an existing app to a new account later is slow, so settle this before 7.4. **No usable Play account today:** the existing Play Console developer account (ID 7306092516095093943) was closed by Google for inactivity on 2024-02-13 and can't be reopened; the $25 fee isn't refunded. A new account is needed. Make it an **organisation** account for Zamevi Inc. (needs the D-U-N-S number): a new *personal* account must run a closed test with at least 12 testers for 14 days before it can publish to production, which would add 2+ weeks to the launch |
| 2.7 | Apple **Paid Apps Agreement** active in App Store Connect → Business: bank account and tax forms (a non-US company files a W-8BEN-E; the Canadian company claims the Canada–US tax treaty) | Client (Account Holder) | ⬜ | **Blocks 4.1 and 4.3**: in-app purchase products and sandbox purchases don't work until it's active |
| 2.8 | Google Play **payments profile** (merchant account) linked in Play Console, with bank and tax details | Client | ⬜ | **Blocks 4.1**: Play won't let you create subscription products without it |
| 2.9 | EU **trader status** (Digital Services Act) declared in App Store Connect and Play Console | Client | ⬜ | **Deferred until a UK/EU launch**: v1 launches in Canada and the US only (your decision, 2026-12-21). Needed before listing in the EU. A trader's address, phone and email are shown on the listing, so use the company's, not a home address |
| 2.10 | Prices per region and tax on sales: the accountant confirms what the company still owes after Apple and Google collect and pay VAT/GST in most countries, including GST/HST registration with the CRA and income tax on the payouts. Apple and Google collect and remit GST/HST on app sales to Canadian consumers | Client + accountant | ⬜ | Price tiers feed 4.1 |
| 2.11 | Health data: PIPEDA (Canada), Quebec Law 25, and US consumer health data laws (Washington My Health My Data Act, Nevada, Connecticut). DPIA written, explicit-consent basis confirmed (app side is 1.7), data processing terms in place with Google/Firebase, the AI provider and RevenueCat, and a short breach-response note for the FTC Health Breach Notification Rule (who to notify, within 60 days). Uses the Privacy Commissioner's business guidance and a DPIA template (lawyer review optional) | Client | ⬜ | v1 is Canada + US only (2026-12-21): **UK/EU GDPR, the UK/EU representative (Art. 27) and transfers out of the UK/EU are deferred until a UK/EU launch**. The pages (2.1) now cover PIPEDA, Quebec and the US health data laws. The app already asks for AI consent and keeps analytics free of health data |
| 2.12 | Self-assessment, written down in about a page, that the app stays outside medical-device rules (Health Canada, UK MHRA, EU MDR), given the AI assistant, the kick counter and the contraction timer; no diagnosis claims (lawyer review optional) | Client | ⬜ | The "not a medical device" wording is already in terms.html and STORE_SUBMISSION.md |
| 2.13 | Outside access removed: Acadyn Tech's access to the Firebase/GCP project, App Store Connect, Play Console, RevenueCat and GitHub removed, or kept only under a written data processing agreement | You | ⬜ | The Firebase project holds health data (2.11). Review every member list and API key, not just user accounts |
| 2.14 | NCMEC electronic service provider registration for Zamevi Inc. (CyberTipline) | You | ⬜ | **v1.1, recommended; not a launch blocker** (Legal and tax, 2026-12-22). It's unclear whether US 18 U.S.C. §2258A reaches a Canadian company with no US presence, and the public CyberTipline form meets the duty to report in the meantime (see 2.15). Free but slow. Open question for the free Law Society referral consult (1A.9): how far §2258A reaches a foreign provider |
| 2.15 | **Child safety, v1**: a child-safety section in the moderator handbook (don't publish, copy or forward the material; don't tell the user who posted it); report to **Cybertip.ca and to the police** where an offence is suspected (Canada's Mandatory Reporting Act; call 911 if a child is in immediate danger); report US-linked cases through the **public NCMEC CyberTipline form**; keep the records at least 21 days as the Act requires (we keep them locked for 1 year); **manual legal hold**: the Privacy Officer disables the user's sign-in (Auth) in the Firebase console | Legal and tax + PM (draft), You (approve), Dev (guard) | ⬜ | **Launch blocker**: the duty to report applies once a moderator sees the material, and v1 has community reports and public profile photos, even though Community AI screening moved to v1.1. The text moves from `docs/specs/COMMUNITY_AI_SCREENING.md` §3d into the v1 moderator handbook. App side: Dev is adding a `deleteAccount` guard that refuses when the user is disabled or has `legalHold`, in the consent build (with 1.7), so a held account's data can't be deleted |

## 3. Backend (production project `newlifejournal-e6826`)

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 3.1 | Secrets set: AI key, `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_SECRET` | You + Client | ⬜ | `firebase functions:secrets:get ANTHROPIC_API_KEY` works |
| 3.2 | AI model enabled on the account, or `AI_MODEL` set | You | ⬜ | Send one test chat after deploying |
| 3.3 | Deploy rules, indexes, storage, functions and hosting **from `dev`** | You | ⬜ | **Must happen before the app ships.** The new app needs the new `aiChat`, the block and report rules and the Storage rules. Answer yes when asked to delete `devSetTier` |
| 3.4 | Load the weekly AI content: `seedWeekData.js` | You | ⬜ | Done when it prints "Wrote 40 pregnancyWeeks documents" |
| 3.5 | At least one moderator granted (`setModerator.js`) | You | ⬜ | |
| 3.6 | Junk "Gsjsns" post removed (F-17) | You | ⛔ | Needs your go-ahead. It's a production data change |
| 3.7 | Legal pages live on Hosting | You | ⛔ | **Release blocker, confirmed by QA 2026-12-22:** nothing is deployed to Hosting, so /privacy, /terms and /health-data all return 404. Needs the legal pages merged (2.1, waiting on the AI provider, 2.3) and then a Hosting deploy (your OK). Done when https://newlifejournal-e6826.web.app/privacy, /terms and /health-data load with real content |

## 4. Purchases (RevenueCat)

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 4.1 | Products in App Store Connect and Play Console, attached to entitlement `premium` in the current offering | Client + You | ⬜ | Waits on 2.7 (Apple) and 2.8 (Play) |
| 4.2 | Webhook points at the `revenueCatWebhook` URL | You | ⬜ | Waits on 3.3 |
| 4.3 | A sandbox purchase unlocks Plus; Restore works | QA | ⬜ | Steps in TESTING_AND_PLANS.md §4 |

## 5. Builds

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 5.1 | EAS `production` env vars: every `EXPO_PUBLIC_*`, the legal URLs, the support email, and the `GOOGLE_SERVICES_*` files | You | ⬜ | `eas env:list --environment production`. The legal URLs wait on 2.1 |
| 5.2 | Play App Signing SHA-1 added to the Firebase Android app | You + Client | ⬜ | Google Sign-In works in an internal-testing build |
| 5.3 | `eas build --profile production --platform all` | You | ⬜ | Must be a new native build; SDK 58 and RN 0.88 can't ship as an over-the-air update |
| 5.4 | Native modules work on RN 0.88 (`react-native-purchases` 8.12, `@react-native-firebase` 25.1) | QA | ⬜ | Checked on the 5.3 build |

## 6. Device QA gate (QA_TEST_PLAN.md)

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 6.1 | Hands-on retest of the v1 fixes (web + iOS Simulator) | QA | ✅ | All passed on d8df043 plus F-09c, F-05b and F-22 |
| 6.2 | **Real-device run.** The app has never run on a physical phone | QA | ⬜ | Waits on 5.3. Use the device matrix in QA_TEST_PLAN.md |
| 6.3 | VoiceOver on a real iPhone (about 10 min) | QA / You | 🟡 | The Simulator accessibility tree passed 6 of 6. Still to check: the tab bar, the Reminders row frame, Edit-details text field labels |
| 6.4 | AI chat end to end through `aiChat` | QA | ⬜ | Needs 3.1–3.3 (or approval to run the Functions emulator) |
| 6.5 | Account deletion (`deleteAccount`) | QA | ⬜ | |
| 6.6 | Offline and resilience cases | QA | ⬜ | |
| 6.7 | Web print dialog: one real click in Chrome and Safari | You | ⬜ | The automated checks passed; the print dialog was stubbed |
| 6.8 | iOS HEIC photos upload (the server accepts JPEG, PNG, WebP and GIF only) | QA | ⬜ | |
| 6.9 | Performance targets on a Pixel 6 and an iPhone SE | QA | ⬜ | Measured on the 5.3 build |
| 6.10 | Every P0 case passes; sign-off table filled | QA | ⬜ | |

## 7. Store submission

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 7.1 | Reviewer account with Plus and a pregnancy at about week 30 | You | ⬜ | Waits on 3.3 |
| 7.2 | Listings, screenshots, privacy answers, age rating | Client + You | ⬜ | The copy is drafted in STORE_SUBMISSION.md. **Country availability: Canada and the US only** (exclude the UK and EU until 2.9 and the GDPR parts of 2.11 are done). Age rating from 2.2 (18+) |
| 7.3 | Category: Medical as secondary; Parenting or Health & Fitness on Play | Client | ⛔ | |
| 7.4 | `eas submit` → TestFlight and internal testing → production | You | ⬜ | Last step |

## 8. Promotion and tagging

| # | Gate | Owner | Status | Evidence / next step |
|---|---|---|---|---|
| 8.1 | Release commit frozen; only blocker fixes land on `dev` afterwards | RM | ⬜ | At code freeze, cut `release/1.0` from `dev` |
| 8.2 | `dev` merged into `main` (82 commits ahead) | You | ⬜ | Only after 6.10. Needs your go-ahead |
| 8.3 | Tag `v1.0.0` on the shipped commit | You | ⬜ | Tag the exact commit that was built for the store |

---

## Critical path

1. **Buy the Zamevi domains now (1A.3), finish the open checks (1A.1), then register the company, Zamevi Inc. (1A.2). The support email is done (1A.4).** This is now the longest lead item: the legal pages (2.1), the store listings (7.2) and the final build all carry the name.
2. **Client:** 2.1–2.5, written with the new name and company. Once the company exists (1A.2), start 2.6–2.9 straight away: the D-U-N-S number and Apple's agreement can take days to weeks, and purchases (section 4) can't be tested without them. The accountant covers 2.10; 2.1, 2.11 and 2.12 are done in-house from official guidance and templates.
3. **Dev:** the rename to Zamevi (1A.5), which can start now, then a QA retest (1A.7). It ships once 1A.1 has cleared.
4. **You:** set the secrets and deploy the backend (3.1–3.5). These can start now; they don't wait on the legal pages, because Hosting can be deployed again later.
5. **You:** set the EAS env vars and run a **preview** build on a real device (5.1, 5.3). This lets QA start 6.2–6.9 before the legal pages are done.
6. **Client + You:** set up the RevenueCat products, then QA runs a sandbox purchase (section 4).
7. **Once everything above is done:** production build → P0 sign-off → submit → merge into `main` and tag.

## Change log

- 2026-12-08: RM created the tracker.
- 2026-12-08: You decided v1 waits for the Littlewell rename. Added section 1A; the critical path now starts with legal clearance.
- 2026-12-09: Section 2 widened to legal, tax and store business setup (2.6–2.12): company-owned developer accounts, Apple Paid Apps Agreement, Play payments profile, EU trader status, sales tax, GDPR health data, medical-device check. 4.1 now waits on 2.7 and 2.8.
- 2026-12-09: You renamed the app to **Zamevi** (za-MEH-vee), replacing Littlewell. S&O's preliminary screen was clean; UKIPO, IP India, MCA, TMview, the social handles and a native-speaker read-aloud are still open (1A.1).
- 2026-12-09: zamevi.com bought (Namecheap). 1A.3 in progress.
- 2026-12-11: support email forwarding live (1A.4). zamevi.com has auto-renew and privacy on; registrar lock and 2FA still to check (1A.3).
- 2026-12-13: company is Canadian — Northern Technology Studio Inc. (federal), Zamevi as business name; replaces 'Zamevi Ltd' (UK). Updated 1A.1, 1A.2, 2.6, 2.7, 2.10 and 2.11.
- 2026-12-13: IP from Acadyn Tech needs a written assignment (1A.9); added 2.13 to remove or contract outside access to the project's accounts.
- 2026-12-13: owner confirmed there is no contract with Acadyn Tech; 1A.9 needs a confirmatory assignment of past work before the launch.
- 2026-12-13: company legal name Zamevi Inc.; Northern Technology Studio becomes its business name.
- 2026-12-13: Corporations Canada preliminary name search for Zamevi: no identical name or trademark; Amevi Enterprises Inc. is the main risk. Full CIPO search still open (1A.1).
- 2026-12-13: Zamevi Inc. incorporation submitted (federal).
- 2026-12-13: zamevi.com forwarding confirmed working; hello@zamevi.com is the company's email with Corporations Canada (1A.4).
- 2026-12-13: zamevi.com Domain Lock and Namecheap 2FA confirmed on (1A.3). Still open: .app, .co, handles, moving the domain to the company.
- 2026-12-15: the old Play Console account is closed (inactivity, Feb 2024); a new organisation account for Zamevi Inc. is needed (2.6). Android launch waits on it and on the D-U-N-S number.
- 2026-12-15: D-U-N-S number requested for Zamevi Inc. (2.6).
- 2026-12-20: Zamevi Inc. incorporated 2026-12-13, corporation number 1844250-9; Ontario registration sent 2026-12-14 (1A.2).
- 2026-12-20: CRA Business Number 733337778 (RC0001) assigned to Zamevi Inc. (1A.2).
- 2026-12-20: Zamevi Inc. added to CRA My Business Account (1A.2).
- 2026-12-21: business bank account applied for at Wealthsimple (1A.2).
- 2026-12-21: no lawyer required: 1A.1, 2.1, 2.11 and 2.12 are done in-house (lawyer review optional). 1A.9 still says a lawyer should check it; to revisit.
- 2026-12-21: legal pages written in-house (2.1 🟡); minimum age 18 (2.2 ✅); reports kept up to 2 years (2.4 ✅); v1 launches in Canada and the US only, UK/EU items deferred (2.9, 2.11, 7.2); added 1.7 health-data consent (US launch blocker), 1.8 reports purge, 1.9 health-data link; FTC breach note added to 2.11.
- 2026-12-22: added 2.14 NCMEC registration (start now) and 2.15 child-safety section in the moderator handbook; both launch blockers (US §2258A, Canada's Mandatory Reporting Act). Community AI screening moved to v1.1 (your decision).
- 2026-12-22: 2.15 now includes the manual legal hold and Dev's `deleteAccount` guard; QA found Hosting empty (/privacy, /terms, /health-data 404), 3.7 is a release blocker.
- 2026-12-22: Legal and tax revised child safety: 2.15 is the v1 launch blocker (handbook, Cybertip.ca and police, public NCMEC form for US-linked cases, ≥21 days preservation (kept 1 year), manual legal hold); NCMEC provider registration (2.14) moves to v1.1, recommended, not a blocker.
