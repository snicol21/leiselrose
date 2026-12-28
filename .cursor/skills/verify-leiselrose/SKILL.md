---
name: verify-leiselrose
description: Drive leiselrose.com the way a client or studio admin does, prove route behavior, and enforce shared-shell, hash-link, brand, and copy invariants. Use when verifying UI, PWA, legal jumps, Studio flows, or a PR that touches layout, template, globals, NavigationSkeleton, or IosResumeRepaint.
---

# Verify Leisel Rose

Agent-facing recipe for proving `leiselrose.com` behavior. Read this cold, then open [feature-map.md](./feature-map.md) before driving any route.

Primary surface: mobile-first Next.js web UI, including standalone PWA. Secondary surfaces: Payload `/admin`, public JSON under `/api/public/*`, staff JSON under `/api/studio/*`.

## Standing rules

- Zero em dashes (U+2014) anywhere in copy, UI strings, metadata, comments, tests, or PR descriptions. Use a comma, colon, period, or parentheses.
- Lean proof for this repo: `pnpm check:hygiene` and `pnpm test`. Do not add multi-minute E2E jobs that hang.
- Do not edit `src/app/(frontend)/globals.css` in a verification-only change. PR #103 owns the iOS PWA CSS clip fix on that file.

## Blast radius

Any PR that touches a shared shell file, UI layout, or PWA chrome must verify phone-width (390x844) plus standalone PWA shell integrity and `/legal` hash jump links before merge. Run `pnpm verify:pwa` for that pass:

- `src/app/(frontend)/layout.tsx`
- `src/app/(frontend)/template.tsx`
- `src/app/(frontend)/globals.css`
- `src/components/NavigationSkeleton.tsx`
- `src/components/IosResumeRepaint.tsx`
- `src/components/RoutePaintRecovery.tsx`
- `src/components/ChunkLoadRecovery.tsx`
- `src/components/ServiceWorkerRegister.tsx`
- `src/components/OfflineBanner.tsx`
- `src/app/(frontend)/studio/layout.tsx`
- `public/sw.js`
- `public/offline.html`
- `src/app/manifest.ts`

Pass means:

1. At 390x844, the page uses `.site-shell` / `.site-scroll[data-scroll-root]` and `.page-enter`. Phone and standalone PWA scroll the document (`window` / `document.scrollingElement`). `.site-scroll` is a layout column, not an `overflow-y: auto` scroller. `html`/`body` keep `overflow-x: clip` and do not use `overflow: hidden` except during an overlay lock.
2. Standalone PWA (`display-mode: standalone`) keeps the same shell: sticky header, document scroll, footer, and a fixed Studio tab bar when signed in as staff.
3. On `/legal`, tapping Privacy, SMS Policy, and Terms jumps to `#privacy`, `#sms`, and `#terms` with no stuck `.route-pending-skeleton`, `.site-main.is-route-pending`, or visible `.route-progress`.

`pnpm verify:pwa` is the on-demand harness for that live pass. It is not part of default CI. One command runs desktop Chromium at 1440x900, mobile WebKit at 390x844, and standalone PWA emulation together. Linux Playwright WebKit catches layout, shell, and before-scroll bugs with real screenshots. iOS CoreAnimation hardware `<video>` compositing still warrants one real-iPhone check when a PR touches `<video>` or the shared shell.

If a live browser pass is out of scope, run the automated invariants in `pnpm check:hygiene` and `pnpm test` and report the live shell/hash checks as inconclusive.

## Launch

From the repo root:

```bash
cp .env.example .env
# set DATABASE_URL and PAYLOAD_SECRET
pnpm install
pnpm seed:admins
SEED_DEMO=true pnpm seed:demo
pnpm dev
```

Ready when `http://localhost:3000` serves the home hero (`Hand-painted nails, made just for you.`) and `/brand/leisel-rose-wordmark.png` returns 200. A TCP listen on port 3000 is not ready.

Required env: `DATABASE_URL`, `PAYLOAD_SECRET`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`. Seeded staff come from `SEED_ADMIN_*` and `SEED_COADMIN_*`. Demo lookbook data is fictional and needs `SEED_DEMO=true`.

Teardown: stop only the process this run started. Do not kill by process name.

Two instances cannot share port 3000 or the same Postgres database. Refuse to double-drive a server you did not start.

This skill's default CI proof does not launch the app. Use Launch only when a live drive is in scope.

Service worker registration runs only when `NODE_ENV=production` (`src/lib/pwa-service-worker.ts`). For SW, `/offline.html`, or cache-header proof, use `pnpm build` then `pnpm start` instead of `pnpm dev`. Ready checks stay the same.

## Doctor

Read-only checks, in order:

1. `pnpm check:hygiene` exits 0 (knip, jscpd, zero U+2014).
2. `pnpm test` exits 0.
3. If a live instance is in scope: `curl -sf http://localhost:3000` returns HTML that includes `site-shell` and `data-scroll-root`.
4. `public/brand/leisel-rose-wordmark.png` and `public/icons/icon-512.png` exist and are non-empty.
5. If Studio is in scope, a staff session can open `/studio`. Logged-out `/studio` redirects to `/login?next=/studio`.

If doctor fails, stop and report the first failing check.

## Drive

Prefer existing harnesses:

- Fast CI: `pnpm check:hygiene` then `pnpm test`
- Live UI, when in scope: Playwright config at `playwright.config.ts`, base URL `http://localhost:3000`, viewports 375x812 and 1280x800. Phone PWA proof stays 390x844 via `pnpm verify:pwa`.
- PWA visual harness, whenever a PR touches UI, shared shell, or PWA layout: `pnpm verify:pwa`
- HTTP: `GET` the route, then follow redirects

`pnpm verify:pwa` drives three projects in one on-demand command:

- Desktop Chromium at 1440x900: `/`, `/lookbook`, `/login`, `/legal`. Pass means zero console and page errors, zero horizontal overflow, a visible home hero wordmark, and healthy lookbook media (muted inline autoplay and poster presence on videos).
- Playwright WebKit at iPhone 390x844 (`hasTouch`, `isMobile`, `deviceScaleFactor` 3) in a normal mobile viewport and in standalone PWA emulation.

Default base URL is `http://localhost:3000`. Point it at a preview or production host with `PLAYWRIGHT_BASE_URL`:

```bash
pnpm verify:pwa
PLAYWRIGHT_BASE_URL=https://your-preview.vercel.app pnpm verify:pwa
PLAYWRIGHT_BASE_URL=https://leiselrose.com pnpm verify:pwa
```

Public WebKit routes: `/`, `/lookbook`, `/legal`. Desktop Chromium also loads `/login`. `tests/pwa/pwa-navigation.spec.ts` also toggles `/login` and checks `/sw.js`, API `Cache-Control`, and media Range. Studio `/studio` and `/studio/sets` run when `VERIFY_PWA_STORAGE_STATE` or `VERIFY_PWA_STAFF_COOKIE` is set, or when localhost has `.integration-test/staff-storage.json` from `pnpm seed:integration`.

Without staff auth, `pnpm verify:pwa` runs 14 passing checks and skips 4 Studio visual tests. With staff auth it should run 18 checks. Current `main` applies staff cookies to every `pwa-navigation.spec.ts` test when staff storage exists, so the public rapid-toggle check looks for `Sign in` and fails. Until that product test is fixed, run public navigation without staff storage, then run Studio visual checks with staff storage.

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
- Lookbook search: `#lookbook-search`
- Legal jumps: `.legal-jump` links named `Privacy`, `SMS Policy`, `Terms`
- Scroll root: document scrolling (`window.scrollY`). `[data-scroll-root]` remains the shared page column.
- Studio gate: `.studio-shell` and kicker `Studio admin`
- Sign in heading: `Sign in`

Drive the mapped route in [feature-map.md](./feature-map.md). Start from the listed auth state. Use a real seeded id or token. Do not invent production credentials.

## Evidence

Capture the action and the resulting state.

- Automated: command, exit code, and failing assertion text
- Live UI: screenshot at 390x844 with the route visible, plus the URL after the action
- PWA harness: before-scroll and after-scroll PNGs from `pnpm verify:pwa`, plus `/legal` jump shots and desktop 1440x900 route shots
- Hash jumps: URL hash, target heading in view, and absence of the loading skeleton
- Auth gates: redirect Location or landed path
- Privacy: public HTML/JSON with no client name, email, phone, or street address

Store live artifacts under `/tmp/verify-leiselrose-$RUN_ID/` or `/opt/cursor/artifacts/`. Cleanup never deletes that directory.

Mocks are allowed only at existing production boundaries: Twilio or Resend dry-run when those providers are unset or when `SMS_DRY_RUN` / `EMAIL_DRY_RUN` / `INTEGRATION_TEST_MODE` is set outside production, local `/media` when Blob is unset.

## Cleanup

Stop the Next.js process this run started, if any. Leave Postgres and seed data in place unless this run created a disposable database. Keep evidence files.

## Helpers

```bash
pnpm check:hygiene
pnpm test
pnpm verify:pwa
pnpm verify:integration
PLAYWRIGHT_BASE_URL=https://leiselrose.com pnpm verify:pwa
node scripts/check-copy.mjs
```

`scripts/check-copy.mjs` fails when any scanned text file contains U+2014. `pnpm check:hygiene` runs knip, jscpd, and that copy scan.

## Automated invariants

These checks encode recurring regressions:

1. Zero U+2014 in source, copy, tests, skills, and workflow files (`scripts/check-copy.mjs`).
2. Shared scroll shell: frontend `layout.tsx` owns `.site-shell` / `.site-scroll`, `template.tsx` owns `.page-enter`, and pages do not add a `100vh` lock, `content-visibility` clip, or `-webkit-overflow-scrolling: touch`.
3. Same-page hash links: `shouldStartRouteProgress` and `NavigationSkeleton` ignore `#anchor` clicks on the current route so `/legal` jump pills cannot stick the loading skeleton.
4. Locked brand artwork: `public/brand/leisel-rose-wordmark.png` and `public/icons/icon-512.png` exist and stay referenced from logo, layout, manifest, and home preload.
5. Manifest `id` and `scope` stay `/` (`src/app/manifest.ts`).
6. API JSON and auth redirects send `Cache-Control: private, no-store` (`src/lib/pwa-cache-headers.ts`, `src/proxy.ts`). Auth redirects also send `Vary: Cookie`.

Phone and standalone PWA use native document scrolling. The unit test fails if a page or page stylesheet adds `-webkit-overflow-scrolling: touch`.

## Rule table

| Rule | Enforced by |
| --- | --- |
| Zero U+2014 | `scripts/check-copy.mjs` via `pnpm check:hygiene` |
| Shared `.site-shell` / `.site-scroll` / `.page-enter` | `tests/unit/verify-invariants.test.ts` |
| Pages do not add `100vh`, `content-visibility`, or page-level `-webkit-overflow-scrolling: touch` | `tests/unit/verify-invariants.test.ts` |
| Same-page hash links skip route progress and navigation skeleton | `tests/unit/route-progress.test.ts`, `tests/unit/navigation-skeleton.test.ts`, `tests/unit/verify-invariants.test.ts` |
| Wordmark and icon-512 stay present and referenced | `tests/unit/verify-invariants.test.ts` |
| Shared shell PRs verify 390x844 PWA shell and `/legal` jumps | This skill, blast-radius section, `pnpm verify:pwa` |
| Manifest `id` and `scope` stay `/` | `src/app/manifest.ts` |
| API JSON and auth redirects stay `private, no-store` | `src/lib/pwa-cache-headers.ts`, `tests/pwa/pwa-navigation.spec.ts` |
