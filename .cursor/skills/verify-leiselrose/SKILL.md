---
name: verify-leiselrose
description: Drive leiselrose.com the way a client or studio admin does, prove route behavior, and enforce shared-shell, hash-link, brand, and copy invariants. Use when verifying UI, PWA, legal jumps, Studio flows, or a PR that touches layout, template, globals, NavigationSkeleton, or IosResumeRepaint.
---

# Verify Leisel Rose

Agent-facing recipe for proving `leiselrose.com` behavior. Read this cold, then open [feature-map.md](./feature-map.md) before driving any route. UI control rules live in [ui-consistency.md](./ui-consistency.md).

Primary surface: mobile-first Next.js web UI, including standalone PWA. Secondary surfaces: Payload `/admin`, public JSON under `/api/public/*`, staff JSON under `/api/studio/*`.

## Standing rules

- Zero em dashes (U+2014) anywhere in copy, UI strings, metadata, comments, tests, or PR descriptions. Use a comma, colon, period, or parentheses.
- Follow [ui-consistency.md](./ui-consistency.md) for primary create CTAs, button hierarchy, search fields, and sentence case.
- Strict lint from PR #203: `pnpm lint` fails on warnings, source comments, explicit `any`, and non-null assertions. Put behavior in names, types, tests, or lint rules.
- Lean proof for this repo: `pnpm check:hygiene` and `pnpm test`. Do not add multi-minute E2E jobs that hang.
- Import boundaries are enforced by `pnpm check:deps`.
- Verify against a production build (`next build` then `next start`), never the dev server. Dev compiles on demand and hides production navigation timing.
- Every check in `pnpm verify` must be targeted and finish in under 2 minutes, except the whole-site nav crawl, which must finish in under 3 minutes. CI verify steps use `timeout-minutes: 4` so a hang fails fast.
- Full live proof, when a PR needs a seeded drive: `pnpm verify`. That command seeds fixtures, builds and starts production when needed, opens test login, and runs shots, launch frames, CLS, dividers, standalone chrome, back-to-top pinning, the targeted nav scroll check, skeleton layout, legal routes, and policy active state. Run `pnpm verify:pwa` separately when a PR touches the shared shell or PWA layout. The whole-site crawl is `pnpm verify:nav-crawl` and stays on demand.
- Do not edit `src/app/(frontend)/globals.css` in a verification-only change. PR #103 owns the iOS PWA CSS clip fix on that file.

## Blast radius

Any PR that touches a shared shell file, UI layout, or PWA chrome must verify phone-width (390x844) plus standalone PWA shell integrity and the `/privacy`, `/sms-policy`, and `/terms` pages before merge. Run `pnpm verify:pwa` for that pass:

- `src/app/(frontend)/layout.tsx`
- `src/app/(frontend)/template.tsx`
- `src/app/(frontend)/globals.css`
- `src/components/NavigationSkeleton.tsx`
- `src/components/LoadingHold.tsx`
- `src/components/CriticalLaunchHead.tsx`
- `src/components/AppLaunchLoader.tsx`
- `src/lib/launch-head-order.ts`
- `src/components/IosResumeRepaint.tsx`
- `src/components/RoutePaintRecovery.tsx`
- `src/components/ChunkLoadRecovery.tsx`
- `src/components/BuildSkewRecovery.tsx`
- `src/components/ServiceWorkerRegister.tsx`
- `src/components/OfflineBanner.tsx`
- `src/components/SiteHeaderClient.tsx`
- `src/components/NavLink.tsx`
- `src/components/StudioNav.tsx`
- `src/components/SiteFooterClient.tsx`
- `src/lib/route-scroll.ts`
- `src/components/FloatingBack.tsx`
- `src/components/BackToTop.tsx`
- `src/components/BackBreadcrumbPathMemory.tsx`
- `src/app/(frontend)/studio/layout.tsx`
- `public/sw.js`
- `public/offline.html`
- `src/app/manifest.ts`

Pass means:

1. At 390x844, the page uses `.site-shell` / `.site-scroll[data-scroll-root]` and `.page-enter`. Phone and standalone PWA scroll the document (`window` / `document.scrollingElement`). `.site-scroll` is a layout column, not an `overflow-y: auto` scroller. `html`/`body` keep `overflow-x: clip` and do not use `overflow: hidden` except during an overlay lock.
2. Standalone PWA (`display-mode: standalone`) keeps the same shell: sticky header, document scroll, footer, and a fixed Studio tab bar when signed in as staff.
3. On `/privacy`, tapping Privacy, SMS policy, and Terms opens `/privacy`, `/sms-policy`, and `/terms` with no stuck `.route-pending-skeleton`, `.site-main.is-route-pending`, or visible `.route-progress`.
4. Home (`/`) hides `.floating-back`. On every other frontend route the button is mounted, but CSS shows `Go back` only in standalone PWA (`display-mode: standalone` or `html[data-pwa-standalone="true"]`). In a normal browser the computed display is `none`. When visible, public pages sit the button about 16px above the viewport bottom. Studio routes sit it above `.studio-nav`. There is no visible `.back-breadcrumb-bar`.
5. Header, drawer, Studio tabs, More sheet, and footer nav start the destination at `scrollY` 0. Any forward link, including a set card, starts the new history entry at the top. Going back from a lookbook set restores that history entry's `window.scrollY`. Console, page, and unhandled errors stay empty, including `Illegal invocation`.

`pnpm verify:pwa` is the on-demand harness for that live pass. It is not part of default CI. One command runs desktop Chromium at 1440x900, mobile WebKit at 390x844, and standalone PWA emulation together. Linux Playwright WebKit catches layout, shell, and before-scroll bugs with real screenshots. iOS CoreAnimation hardware `<video>` compositing still warrants one real-iPhone check when a PR touches `<video>` or the shared shell.

If a live browser pass is out of scope, run the automated invariants in `pnpm check:hygiene` and `pnpm test` and report the live shell/hash checks as inconclusive.

## Launch

Fastest path from a fresh clone, using local Postgres or a Neon test branch:

```bash
pnpm verify
```

From a fresh clone, `pnpm verify` installs dependencies when `node_modules` is missing, then seeds and drives the app.

`pnpm verify:setup` writes `.env` when it is missing, starts local Postgres when needed, seeds admins, demo sets, integration clients, a lookbook heart, priced earnings rows, and a booking, then installs Playwright Chromium and WebKit. `pnpm verify` builds when `.next/BUILD_ID` is missing, starts `pnpm start` with `TEST_LOGIN=true`, `INTEGRATION_TEST_MODE=true`, `SMS_DRY_RUN=true`, and `EMAIL_DRY_RUN=true`, then runs the live checks. `pnpm verify:pwa` stays a separate on-demand pass.

Manual fallback:

```bash
cp .env.example .env
# set DATABASE_URL and PAYLOAD_SECRET
pnpm install
pnpm seed:admins
SEED_DEMO=true pnpm seed:demo
ALLOW_TEST_SEED=true pnpm seed:integration
pnpm build
pnpm start
```

Ready when `http://localhost:3000` serves the home hero (`Hand-painted nails, made just for you.`) and `/brand/leisel-rose-wordmark.png` returns 200. A TCP listen on port 3000 is not ready.

Required env: `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`. Seeded staff come from `SEED_ADMIN_*` and `SEED_COADMIN_*`. Demo lookbook data is fictional and needs `SEED_DEMO=true`.

Test login: `POST /api/test/login` with `{ "as": "staff" }` or `{ "as": "client" }` skips SMS for the seeded integration users. It returns 404 unless `TEST_LOGIN=true` and `INTEGRATION_TEST_MODE=true`, and it hard-refuses when `VERCEL_ENV=production` or `DATABASE_URL` looks like production. `pnpm verify:login` writes `.integration-test/staff-storage.json` and `.integration-test/client-storage.json`.

Teardown: stop only the process this run started. Do not kill by process name.

Two instances cannot share port 3000 or the same Postgres database. Refuse to double-drive a server you did not start.

This skill's default CI proof does not launch the app. Use Launch only when a live drive is in scope.

Service worker registration runs only when `NODE_ENV=production` (`src/lib/pwa-service-worker.ts`). Live proof uses `pnpm build` then `pnpm start`. Ready checks stay the same. Wait until deferred stylesheets leave `media="print"`, standalone launch is `done` or skipped, route skeletons have left `.site-main`, and fonts are loaded before judging layout.

## Doctor

Read-only checks, in order:

1. `pnpm check:hygiene` exits 0 (knip, jscpd, zero U+2014, structure invariants, import boundaries).
2. `pnpm test` exits 0. Live Studio card checks in that suite need a warm `http://localhost:3000`. If they fail on a cold start, launch the app, wait until `/studio/sets` compiles, and re-run.
3. If a live instance is in scope: `curl -sf http://localhost:3000` returns HTML that includes `site-shell` and `data-scroll-root`.
4. `public/brand/leisel-rose-wordmark.png` and `public/icons/icon-512.png` exist and are non-empty.
5. If Studio is in scope, a staff session can open `/studio`. Logged-out `/studio` redirects to `/login?next=/studio`.

If doctor fails, stop and report the first failing check.

## Drive

Prefer existing harnesses:

- Fast CI: `pnpm lint`, `pnpm check:hygiene`, then `pnpm test`. CI also asserts `POST /api/test/login` stays 404 without test flags.
- One-command live proof: `pnpm verify`
- Screenshots: `pnpm verify:shots` writes 390x844 and 1280x800 PNGs for `/`, `/lookbook`, `/login`, `/privacy`, `/about`, `/my-nails`, `/studio`, `/studio/sets`, and `/studio/earnings`
- Launch frames: `pnpm verify:launch` captures a standalone WebKit strip, diffs the first overlay against `public/splash/apple-splash-1170x2532.png`, checks the overlay covers the viewport, keeps `.site-shell` hidden until fade, and blocks stylesheets to prove skip-link and launch labels stay hidden
- CLS: `pnpm verify:cls` fails when a mapped public route exceeds 0.05 at 390 or 1280
- Dividers: `pnpm verify:dividers` checks vine, swash, vine order
- Standalone chrome: `pnpm verify:chrome` checks edge-pinned header, floating back, and Studio tab bar
- Back-to-top pin: `pnpm verify:fab` checks `.back-to-top` stays on the viewport after `FloatingBack` and `BackToTop` portal to `document.body`, and that standalone `.floating-back` is displayed, opacity 1, `is-visible`, and inside the viewport on lookbook, a lookbook set, studio sets, a studio set, and studio home
- Fixed bottom chrome: `pnpm verify:fixed-bottom` checks Studio nav stays within 2px of the viewport bottom, and the floating buttons keep their pinned gap, after focusing and blurring Spotlight title, opening and closing Spotlight tag, scrolling to the bottom and back, and history back
- Overscroll chrome: `pnpm verify:overscroll` opens signed-in `/my-nails` at 390x844 standalone, scrolls down, returns to the top, dispatches rubber-band visualViewport resize and scroll values, scrolls down again, and checks the header keeps its safe-area padding and the floating buttons stay within 40px of the viewport bottom
- Skeleton layout: `pnpm verify:skeletons` starts its own production server on port 3011 and compares route skeletons with loaded page spacing
- Client card history: `pnpm verify:client-card-history` opens Studio clients at 390px, checks tapping a card opens history, and checks More opens the menu without navigating
- Set card actions: `pnpm verify:set-card-actions` opens client history at 390px and checks Venmo QR and Lookbook buttons keep at least 8px gap with and without notes or tip
- Name rose align: `pnpm verify:name-rose-align` opens Studio clients, a client detail heading, preview, and My nails at 390px and checks each name rose stem sits on the text baseline, the bloom stays at or under cap height, and the rose center stays within 3px of the caps center
- Save toast: `pnpm verify:toast` saves a Studio set at 390px in WebKit and checks the toast sits in the top 20% of the viewport, stays clear of `.floating-back`, `.back-to-top`, and `.studio-nav`, leaves a nearby page control tappable, and dismisses on tap
- Automatic reminders: `pnpm verify:auto-reminders` unit-tests the 24 hour send window, Mountain Time quiet hours, fallback button visibility, and the secured hourly cron route with Twilio mocked. It must finish in under 2 minutes.
- Legal routes: `pnpm verify:legal-routes` checks `/privacy`, `/sms-policy`, `/terms`, legacy redirects, and the sitemap
- Policy active state: `pnpm verify:nav-active` checks footer and `.legal-jump` `aria-current="page"` on the current policy page
- Nav scroll intent: `pnpm verify:nav-scroll` is the targeted check. It uses one WebKit browser at 390x844 standalone against `next start`, discovers routes from the Next.js manifest plus seeded ids, collects nav links once per role, taps each unique href once from a page scrolled to the bottom, and checks one drill-down per list type. Each drill-down asserts the new page starts at `scrollY` 0 and Back restores the saved offset for that history entry. Roles run in parallel. It must finish in under 2 minutes and prints timing. Client navigation has one loading owner: the destination skeleton from the target href. The current page stays until that skeleton or the new page is ready, and the old page does not return after it hides.
- Whole-site nav crawl: `pnpm verify:nav-crawl` walks discovered routes and stays on demand. It must finish in under 3 minutes.
- Live UI, when in scope: Playwright config at `playwright.config.ts`, base URL `http://localhost:3000`, viewports 375x812 and 1280x800. Phone PWA proof stays 390x844 via `pnpm verify:pwa`.
- PWA visual harness, whenever a PR touches UI, shared shell, or PWA layout: `pnpm verify:pwa`
- HTTP: `GET` the route, then follow redirects

`pnpm verify:pwa` drives three projects in one on-demand command:

- Desktop Chromium at 1440x900: `/`, `/lookbook`, `/login`, `/privacy`. Pass means zero console and page errors, zero horizontal overflow, a visible home hero wordmark, and healthy lookbook media (muted inline autoplay and poster presence on videos).
- Playwright WebKit at iPhone 390x844 (`hasTouch`, `isMobile`, `deviceScaleFactor` 3) in a normal mobile viewport and in standalone PWA emulation.

Default base URL is `http://localhost:3000`. Point it at a preview or production host with `PLAYWRIGHT_BASE_URL`:

```bash
pnpm verify:pwa
PLAYWRIGHT_BASE_URL=https://your-preview.vercel.app pnpm verify:pwa
PLAYWRIGHT_BASE_URL=https://leiselrose.com pnpm verify:pwa
```

Public WebKit routes: `/`, `/lookbook`, `/privacy`. Desktop Chromium also loads `/login`. `tests/pwa/pwa-navigation.spec.ts` also toggles `/login` and checks `/sw.js`, API `Cache-Control`, media Range, header Lookbook starting at the top, and lookbook detail back restoring the grid. Studio `/studio`, `/studio/sets`, and Studio floating-back checks run when `VERIFY_PWA_STORAGE_STATE` or `VERIFY_PWA_STAFF_COOKIE` is set, or when localhost has `.integration-test/staff-storage.json` from `pnpm seed:integration`.

`pnpm verify:pwa` currently lists 26 checks. Without staff auth it should pass 18 and skip 8 Studio checks. With staff auth it should run all 26. Public rapid-toggle tests clear storage state, so staff cookies no longer hide `Sign in`.

Desktop lookbook media health requires at least one featured video. `SEED_DEMO=true pnpm seed:demo` seeds still photos only. `ALLOW_TEST_SEED=true pnpm seed:integration` adds `ITEST Lookbook Clip`.

Current product harness gaps, confirmed on local `main` after native document scroll:

- Public floating-back checks still measure `shellBottom - backBottom` against `.site-shell`. After document scroll, `.site-shell` grows with the page, so a correctly placed button can fail that assertion. Live proof is the viewport gap: `window.innerHeight - backButton.bottom` near 16px on public pages.
- Studio `/studio` shell checks compare floating-back and back-to-top bottoms immediately after scroll. Back-to-top can still be mid-fade (`opacity` near 0, 10px lower) for about two seconds. Wait until `.back-to-top.is-visible` has opacity 1 and no running fade before judging alignment.
- Followed `/login?_rsc=` flights currently land on `Cache-Control: no-store`. The first `/login` document response still sends `private, no-store`.

If those harness assertions fail, re-check the live viewport, fade, and header behavior before calling the UI broken. Do not edit product tests in a verification-skill-only change.

Screenshots land in `VERIFY_PWA_ARTIFACT_DIR`, else `/opt/cursor/artifacts/verify-pwa` when that artifacts root exists, else `test-results/verify-pwa`. Install browsers once with `pnpm exec playwright install chromium webkit` if they are missing. Do not add those browser binaries to GitHub Actions CI.

Full write-path proof uses `pnpm verify:integration` against local Postgres or the Neon `integration-test` branch. Never point that command at production. The suite covers OTP login, `/my-nails`, logout, Studio mutations, media Range serving, SVG rejection, disabled login, IDOR, and receipt PII stripping. Dry-run flags `SMS_DRY_RUN`, `EMAIL_DRY_RUN`, and `INTEGRATION_TEST_MODE` capture outbound messages and hard-refuse when `VERCEL_ENV=production`.

```bash
ALLOW_TEST_SEED=true INTEGRATION_TEST_MODE=true SMS_DRY_RUN=true EMAIL_DRY_RUN=true pnpm verify:integration
# Neon integration-test branch:
TEST_DATABASE=true ALLOW_TEST_SEED=true INTEGRATION_TEST_MODE=true SMS_DRY_RUN=true EMAIL_DRY_RUN=true pnpm verify:integration
```

Phone width already triggers the shared shell through `@media (max-width: 768px), (display-mode: standalone)`. The standalone project also patches `matchMedia('(display-mode: standalone)')` and applies the 390x844 standalone safe-area floor, because Linux Playwright WebKit cannot flip the CSS `display-mode` feature by itself.

Stable handles:

- Home CTA: role link `Explore the lookbook`
- Header: logo `Leisel Rose home`, `Lookbook`, signed-in `My nails`, logged-out `Sign in`, phone `Menu`
- Lookbook search: `#lookbook-search`. The field keeps local keystrokes, including spaces. After a short debounce, wait for `?q=`. SMS search `#sms-search` uses the same `useUrlSearchInput` debounce.
- Studio list search: `#set-search`, `#client-search`, `#appointment-search`. These filter locally and do not write `?q=`.
- Lookbook filters: button `Filters` opens the filter panel. Colors live in that panel as a `Colors` section. Studio colors stay button `Colors` or `+ Colors`, sheet title `Colors`
- Lookbook sort: radiogroup `Sort sets` with `Newest` and `Most loved`
- Legal jumps: `.legal-jump` links named `Privacy`, `SMS policy`, `Terms`. Prefer the in-page `Legal sections` nav when the footer repeats those names.
- Floating back: button `Go back` (`.floating-back`). Visible only in standalone PWA.
- Receipt pay: button `Pay with Venmo`, tip field label `Add a tip`, placeholder `e.g. $10`, link `Continue to Venmo`
- Studio Venmo: button `Venmo QR` on a priced set
- Link previews: read `meta[property="og:image"]` and GET that hashed URL. Bare `/opengraph-image` paths 404 because Next appends a six-character suffix. Logged-out hashed `/studio/opengraph-image-*` must still return PNG.
- Scroll root: document scrolling (`window.scrollY`). `[data-scroll-root]` remains the shared page column. `.site-scroll` `scrollTop` stays 0.
- Studio gate: `.studio-shell` and kicker `Studio admin`
- Sign in heading: `Sign in`

Drive the mapped route in [feature-map.md](./feature-map.md). Start from the listed auth state. Use a real seeded id or token. Do not invent production credentials.

## Evidence

Capture the action and the resulting state.

- Automated: command, exit code, and failing assertion text
- Live UI: screenshot at 390x844 with the route visible, plus the URL after the action
- PWA harness: before-scroll and after-scroll PNGs from `pnpm verify:pwa`, plus policy page shots and desktop 1440x900 route shots
- Policy pages: `/privacy`, `/sms-policy`, and `/terms` headings, plus `/legal` redirect and leftover hash forwarding
- Auth gates: redirect Location or landed path
- Privacy: public HTML/JSON with no client name, email, phone, or street address

Store live artifacts under `/tmp/verify-leiselrose-$RUN_ID/` or `/opt/cursor/artifacts/`. Cleanup never deletes that directory.

Mocks are allowed only at existing production boundaries: Twilio or Resend dry-run when those providers are unset or when `SMS_DRY_RUN` / `EMAIL_DRY_RUN` / `INTEGRATION_TEST_MODE` is set outside production, local `/media` when Blob is unset.

Direct Vercel Blob uploads need `BLOB_READ_WRITE_TOKEN`. Local proof without that token: staff `GET /api/studio/media/blob` returns `{ enabled: false }`, anonymous GET returns 401, and set forms fall back to multipart `/media` uploads. Live Blob PUT proof is `verified-unreachable` until that token is set.

Blur-up placeholders: staff `GET /api/studio/media/placeholders` returns `{ remaining }`. Anonymous GET returns 401. `pnpm backfill:media-placeholders` is the CLI sibling. Demo and integration seeds already write placeholders, so `remaining` can be 0.

## Cleanup

Stop the Next.js process this run started, if any. Leave Postgres and seed data in place unless this run created a disposable database. Keep evidence files.

## Helpers

```bash
pnpm verify:setup
pnpm verify
pnpm verify:login
pnpm verify:shots
pnpm verify:launch
pnpm verify:cls
pnpm verify:dividers
pnpm verify:chrome
pnpm verify:fab
pnpm verify:fixed-bottom
pnpm verify:overscroll
pnpm verify:nav-scroll
pnpm verify:nav-crawl
pnpm verify:skeletons
pnpm verify:legal-routes
pnpm verify:nav-active
pnpm verify:client-card-history
pnpm verify:set-card-actions
pnpm verify:name-rose-align
pnpm verify:toast
pnpm verify:auto-reminders
pnpm check:hygiene
pnpm check:deps
pnpm test
pnpm verify:pwa
pnpm verify:integration
pnpm backfill:media-placeholders
pnpm backfill:sms-opt-in
PLAYWRIGHT_BASE_URL=https://leiselrose.com pnpm verify:pwa
node scripts/check-copy.mjs
```

`scripts/check-copy.mjs` fails when any scanned text file contains U+2014. `pnpm check:hygiene` runs knip, jscpd, that copy scan, `pnpm check:structure`, and `pnpm check:deps`. Import boundaries are enforced by `pnpm check:deps`.

## Automated invariants

These checks encode recurring regressions:

1. Zero U+2014 in source, copy, tests, skills, and workflow files (`scripts/check-copy.mjs`).
2. Shared scroll shell: frontend `layout.tsx` owns `.site-shell` / `.site-scroll`, `template.tsx` owns `.page-enter`, and pages do not add a `100vh` lock, `content-visibility` clip, or `-webkit-overflow-scrolling: touch`.
3. Same-page hash links: `shouldStartRouteProgress` and `NavigationSkeleton` ignore `#anchor` clicks on the current route so leftover in-page hashes cannot stick the loading skeleton.
4. Locked brand artwork: `public/brand/leisel-rose-wordmark.png` and `public/icons/icon-512.png` exist and stay referenced from logo, layout, manifest, and home preload.
5. Manifest `id` and `scope` stay `/` (`src/app/manifest.ts`).
6. API JSON and auth redirects send `Cache-Control: private, no-store` (`src/lib/pwa-cache-headers.ts`, `src/proxy.ts`). Auth redirects also send `Vary: Cookie`.
7. After `pnpm build`, `pnpm check:bundle` fails when `.next/static` JS exceeds the CI budget.

Phone and standalone PWA use native document scrolling. The unit test fails if a page or page stylesheet adds `-webkit-overflow-scrolling: touch`. Lookbook to Home scroll restoration reads and writes `window.scrollY`. `src/lib/route-scroll.ts` binds `scrollTo` on the node or window so restoration cannot throw `Illegal invocation`.

## Rule table

| Rule | Enforced by |
| --- | --- |
| Zero U+2014 | `scripts/check-copy.mjs` via `pnpm check:hygiene` |
| No source comments, sentence case, brand hashes, SMS greeting, skip-link, sticky legal headings | `scripts/check-structure.mjs` via `pnpm check:structure` |
| Import boundaries (client vs server, lib layering, cycles, route segments) | `pnpm check:deps` via `pnpm check:hygiene` |
| Strict lint with zero warnings | `pnpm lint` (`eslint . --max-warnings 0`) |
| Test login stays closed in production and without flags | `src/lib/test-mode.ts`, `src/app/(frontend)/api/test/login/route.ts`, `tests/unit/test-mode.test.ts`, CI curl |
| Heading dividers alternate vine then swash | `pnpm verify:dividers`, `tests/e2e/heading-divider.spec.ts` |
| Standalone launch stays dark and matches the splash | `pnpm verify:launch` |
| Back-to-top stays pinned to the viewport | `pnpm verify:fab` |
| Studio nav and floating buttons stay pinned after keyboard, select, scroll, and history back | `pnpm verify:fixed-bottom` |
| Header safe-area padding and floating buttons stay pinned after standalone rubber-band overscroll | `pnpm verify:overscroll` |
| Route skeletons match loaded page spacing | `pnpm verify:skeletons` |
| Studio client cards open history, and More stays a separate hit area | `pnpm verify:client-card-history` |
| Client history set card actions keep at least 8px gap | `pnpm verify:set-card-actions` |
| Studio name roses stand on the baseline with the bloom at cap height | `pnpm verify:name-rose-align` |
| Studio save toasts sit at the top and dismiss on tap | `pnpm verify:toast` |
| Policy pages, redirects, and sitemap stay current | `pnpm verify:legal-routes` |
| Current policy links expose `aria-current="page"` | `pnpm verify:nav-active` |
| Public CLS stays under 0.05 at 390 and 1280 | `pnpm verify:cls` |
| Shared `.site-shell` / `.site-scroll` / `.page-enter` | `tests/unit/verify-invariants.test.ts` |
| Pages do not add `100vh`, `content-visibility`, or page-level `-webkit-overflow-scrolling: touch` | `tests/unit/verify-invariants.test.ts` |
| Same-page hash links skip route progress and navigation skeleton | `tests/unit/route-progress.test.ts`, `tests/unit/navigation-skeleton.test.ts`, `tests/unit/verify-invariants.test.ts` |
| Wordmark and icon-512 stay present and referenced | `tests/unit/verify-invariants.test.ts` |
| Shared shell PRs verify 390x844 PWA shell and policy pages | This skill, blast-radius section, `pnpm verify:pwa` |
| Manifest `id` and `scope` stay `/` | `src/app/manifest.ts` |
| API JSON and auth redirects stay `private, no-store` | `src/lib/pwa-cache-headers.ts`, `tests/pwa/pwa-navigation.spec.ts` |
| Built JS stays inside the CI bundle budget | `scripts/check-bundle-budget.mjs`, `pnpm check:bundle` |
| Lookbook and set detail keep the shared public queries | `tests/unit/perf-guards.test.ts` |
| Header, drawer, Studio tabs, More sheet, and footer nav use NavLink and start destinations at the top | `src/components/NavLink.tsx`, `leiselrose/nav-region-links`, `tests/unit/nav-region-links.test.ts`, `pnpm verify:nav-scroll`, `tests/e2e/nav-scroll.spec.ts` |
| Primary create CTAs, button hierarchy, search fields, and sentence case | [ui-consistency.md](./ui-consistency.md), `tests/unit/ui-consistency.test.ts` |
