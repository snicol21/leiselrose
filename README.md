# Leisel Rose

Invite-only nail art studio site for [leiselrose.com](https://leiselrose.com). Phase 1 includes the public Gloss Noir lookbook, client portal, photo-card receipts, and a mobile studio dashboard for Leisel (`admin`) and Spencer (`co_admin`).

## Stack

- Next.js App Router + TypeScript
- Payload CMS 3 with `@payloadcms/db-postgres` (Neon Postgres via `DATABASE_URL`)
- `@payloadcms/storage-vercel-blob` when `BLOB_READ_WRITE_TOKEN` is set; local `/media` fallback otherwise
- Twilio SMS with dry-run logging when Twilio env vars are unset
- Resend email for 6-digit sign-in codes when `RESEND_API_KEY` is set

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
- `/legal`: privacy, SMS, and terms, including hands-only Lookbook photo permission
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
| `SEED_*` | CLI bootstrap only |

## Scripts

- `pnpm lint`
- `pnpm typecheck`
- `pnpm check:deadcode`
- `pnpm check:dupes`
- `pnpm check:copy`
- `pnpm check:hygiene`
- `pnpm build`
- `pnpm test`
- `pnpm test:e2e`
- `pnpm verify:pwa` (on-demand desktop Chromium 1440x900, mobile WebKit 390x844, and standalone PWA; not part of CI)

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
