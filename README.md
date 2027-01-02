# Leisel Rose

Invite-only nail art studio site for [leiselrose.com](https://leiselrose.com). Phase 1 includes the public Gloss Noir lookbook, client portal, photo-card receipts, and a mobile studio dashboard for Leisel (`admin`) and Spencer (`co_admin`).

## Stack

- Next.js App Router + TypeScript
- Payload CMS 3 with `@payloadcms/db-postgres` (Neon Postgres via `DATABASE_URL`)
- `@payloadcms/storage-vercel-blob` when `BLOB_READ_WRITE_TOKEN` is set; local `/media` fallback otherwise
- Twilio SMS with dry-run logging when Twilio env vars are unset, or when `SMS_DRY_RUN=true` / `INTEGRATION_TEST_MODE=true` outside production
- Resend email for 6-digit sign-in codes when `RESEND_API_KEY` is set, with `EMAIL_DRY_RUN=true` capture outside production

## Local setup

```bash
cp .env.example .env
# set DATABASE_URL and PAYLOAD_SECRET
pnpm install
pnpm seed:admins
SEED_DEMO=true pnpm seed:demo
pnpm dev
```

Open:

- `/` and `/lookbook`: public lookbook (no client PII)
- `/login`: everyone uses a 6-digit code by phone (default) or email; admins land in `/studio`. Backup password sign-in stays available for admins.
- `/privacy`, `/sms-policy`, and `/terms`: privacy, SMS, and terms, including hands-only Lookbook photo permission
- `/studio/admins`: add or promote studio admins
- `/invite/[token]`: redirects to `/login`
- `/my-nails`: client history
- `/receipt/[shareToken]`: shareable photo-card receipt
- `/studio`: Leisel & Spencer dashboard
- `/studio/activity`: paginated studio activity with unread tracking
- `/admin`: Payload admin

## Admin bootstrap

Never commit production credentials. Seed staff from environment variables:

```bash
SEED_ADMIN_EMAIL=...
SEED_ADMIN_PASSWORD=...
SEED_COADMIN_EMAIL=...
SEED_COADMIN_PASSWORD=...
pnpm seed:admins
```

Payload first-user creation is allowed only when the `users` collection is empty, and that first user is forced to `admin`. After that, client accounts are created only by studio staff.

## Environment variables

See `.env.example`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon / Postgres connection string |
| `PAYLOAD_SECRET` | Payload auth secret |
| `NEXT_PUBLIC_APP_URL` | Public site URL used in SMS links |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob; omit for local filesystem media |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | Live SMS; omit for dry-run |
| `RESEND_API_KEY` / `EMAIL_FROM` | Email 6-digit codes; SMS login still works if unset |
| `SMS_DRY_RUN` / `EMAIL_DRY_RUN` / `INTEGRATION_TEST_MODE` | Capture outbound SMS and email without calling Twilio or Resend. Hard-refused when `VERCEL_ENV=production`. |
| `ALLOW_TEST_SEED` / `TEST_DATABASE` | Required by `pnpm seed:integration`. Production database URLs are refused. |
| `TEST_LOGIN` | Test-only `/api/test/login` for seeded staff and client fixtures. Needs `INTEGRATION_TEST_MODE=true`. Hard-refused in production. |
| `SEED_*` | CLI bootstrap only |

## Scripts

- `pnpm lint`
- `pnpm typecheck`
- `pnpm check:deadcode`
- `pnpm check:dupes`
- `pnpm check:copy`
- `pnpm check:deps`
- `pnpm check:hygiene`
- `pnpm build`
- `pnpm test`
- `pnpm test:e2e`
- `pnpm verify:pwa` (on-demand desktop Chromium 1440x900, mobile WebKit 390x844, and standalone PWA; not part of CI)
- `pnpm verify:scroll-pin` (iPhone 14 WebKit thumb-scroll pin check against a production build)
- `pnpm verify:ios-scroll-pin` (iOS Simulator Mobile Safari pin check; used by the macOS workflow)
- `pnpm verify:setup` seeds local Postgres or a Neon test branch, writes fixture storage, and installs Playwright browsers
- `pnpm verify` runs setup, test login, hygiene, lint, typecheck, unit tests, 390/1280 screenshots, launch frames, CLS, dividers, and standalone chrome
- `pnpm seed:integration`
- `pnpm verify:integration` (on-demand end-to-end suite against a test database; not part of CI)
- `pnpm backfill:sms-opt-in` (idempotent client SMS opt-in backfill; skips admins and STOP rows)

## Integration tests

`pnpm verify:integration` seeds deterministic staff and client accounts, starts or reuses the local app, and runs authenticated Studio, OTP, mutation, upload, receipt, and permission checks. It never sends real SMS or email.

Use a fresh local Postgres database or the Neon `integration-test` branch. Do not point this at production.

Local Postgres:

```bash
ALLOW_TEST_SEED=true INTEGRATION_TEST_MODE=true SMS_DRY_RUN=true EMAIL_DRY_RUN=true pnpm verify:integration
```

Neon `integration-test` branch:

```bash
# DATABASE_URL must be the Neon integration-test branch, never the production main branch.
TEST_DATABASE=true ALLOW_TEST_SEED=true INTEGRATION_TEST_MODE=true SMS_DRY_RUN=true EMAIL_DRY_RUN=true pnpm verify:integration
```

After `pnpm seed:integration`, `pnpm verify:pwa` picks up `.integration-test/staff-storage.json` on localhost and runs all 14 checks, including the 4 Studio tests.

## iOS Simulator scroll pin check

Linux Playwright WebKit can miss iPhone-only Studio nav and floating-button unpinning. The `iOS Simulator scroll pin` workflow boots an iPhone simulator on `macos-latest`, drives Mobile Safari, and asserts the Studio tab bar stays within 2px of `visualViewport.height` while the page is flicked.

The workflow runs on pull requests whose diff touches `src/**/*.css`, layout or template files, components with Nav, Fab, Shell, or Layout in the name, motion or animation code, or `package.json`. It can also be started with `workflow_dispatch`. macOS minutes cost more, so unrelated PRs skip the simulator job. The simulator job currently uses `continue-on-error: true`, so a failure does not block merge. Keep `pnpm verify:scroll-pin` in the normal Linux CI build.

To mark it required before merge, after the Safari session is reliable:

1. Open the repository on GitHub, then Settings, then Branches (or Rulesets).
2. Edit the protection rule for `main`.
3. Enable Require status checks to pass before merging.
4. Search for `iOS Simulator scroll pin / simulator` and add that check. Also keep `CI / build` required.
5. Save the rule. After the first matching PR run, the check name appears in the search list.

Until that check is required, treat a simulator failure as a signal to inspect the uploaded screenshots and Appium log.

## PWA updates

The installed app fetches `/` from the network first, with a 3 second timeout, then falls back to the cached launch document and `/offline.html`. After a deploy, `/api/public/build` reports the current build id so a stale shell can reload once.

Vercel Skew Protection keeps clients on one deployment while a new build rolls out. Enable it in the Vercel project dashboard under Settings, Advanced, Skew Protection. This repo does not change that project setting.

## Privacy & safety

- No public sign-up
- Clients are created with name + phone; email is optional and placeholder emails stay hidden
- Clients and admins sign in with a passwordless 6-digit SMS code
- Admin email + password remains a break-glass fallback on `/login` and `/admin`
- Any admin can add another admin or promote/demote roles, except they cannot demote themselves or the last admin
- Public lookbook and receipts never include client names, emails, phones, or addresses
- No home street address is collected or displayed
- SMS opt-in is tracked per client; `STOP` on `/api/twilio/inbound` opts the matching phone out
- Co-admin can see clients, sets, and the SMS activity log
