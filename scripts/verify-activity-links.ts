import 'dotenv/config'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import {
  INTEGRATION_CLIENT_EMAIL,
  INTEGRATION_STAFF_EMAIL,
} from '../src/lib/integration-fixtures'
import { studioActivityHref } from '../src/lib/studio-activity-links'
import type { StudioActivityKind, StudioActivityItem } from '../src/lib/studio-activity'
import { applyVerifyEnv, fail, stopProcess, waitForAppReady } from './verify-lib'

const ACTIVITY_PORT = process.env.ACTIVITY_LINKS_PORT || '3010'
const MARKER = 'ITEST activity link'
const REQUIRED_KINDS: StudioActivityKind[] = [
  'client_added',
  'invite_sent',
  'client_signed_in',
  'reminder_sent',
  'appointment_scheduled',
  'appointment_completed',
  'set_saved',
]

function cookieHeader(token: string) {
  return `payload-token=${token}`
}

async function staffToken(base: string) {
  const response = await fetch(`${base}/api/test/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ as: 'staff' }),
  })
  if (!response.ok) fail(`Test login as staff failed with HTTP ${response.status}.`)
  const cookie =
    response.headers.getSetCookie?.().find((value) => value.startsWith('payload-token=')) ||
    response.headers.get('set-cookie')
  const token = cookie?.match(/payload-token=([^;]+)/)?.[1]
  if (!token) fail('Test login as staff did not set payload-token.')
  return token
}

async function loadAllActivity(base: string, token: string) {
  const items: StudioActivityItem[] = []
  let page = 1
  let hasMore = true
  while (hasMore) {
    const response = await fetch(`${base}/api/studio/activity?filter=all&page=${page}&limit=50`, {
      headers: { cookie: cookieHeader(token) },
    })
    if (!response.ok) fail(`Activity API returned HTTP ${response.status}.`)
    const body = (await response.json()) as { items?: StudioActivityItem[]; hasMore?: boolean }
    if (!Array.isArray(body.items)) fail('Activity API did not return items.')
    items.push(...body.items)
    hasMore = Boolean(body.hasMore)
    page += 1
    if (page > 40) fail('Activity API pagination did not finish.')
  }
  return items
}

function isNotFound(status: number, url: string) {
  if (status === 404) return true
  return new URL(url).pathname === '/_not-found'
}

async function assertHrefOk(base: string, token: string, href: string, itemId: string) {
  const response = await fetch(`${base}${href}`, {
    headers: { cookie: cookieHeader(token) },
    redirect: 'follow',
  })
  if (isNotFound(response.status, response.url)) {
    fail(`Activity ${itemId} linked to ${href} and landed on a missing page.`)
  }
  if (!response.ok) fail(`Activity ${itemId} linked to ${href} and returned HTTP ${response.status}.`)
}

async function seedActivityFixtures() {
  const payload = await getPayload({ config })
  const staff = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: INTEGRATION_STAFF_EMAIL } },
  })
  const client = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: INTEGRATION_CLIENT_EMAIL } },
  })
  const staffUser = staff.docs[0]
  const clientUser = client.docs[0]
  if (!staffUser || !clientUser) fail('Seed the integration staff and client before checking activity links.')

  const now = new Date()
  await payload.update({
    collection: 'users',
    id: clientUser.id,
    overrideAccess: true,
    data: {
      welcomeSentAt: clientUser.welcomeSentAt || now.toISOString(),
      firstSignedInAt: clientUser.firstSignedInAt || now.toISOString(),
    },
  })

  const existingAppointments = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    limit: 1,
    where: { notes: { equals: `${MARKER} appointment` } },
  })
  if (!existingAppointments.docs[0]) {
    await payload.create({
      collection: 'appointments',
      overrideAccess: true,
      data: {
        client: clientUser.id,
        scheduledFor: new Date(now.getTime() + 86400000).toISOString(),
        status: 'scheduled',
        reminderSentAt: now.toISOString(),
        notes: `${MARKER} appointment`,
      },
    })
    await payload.create({
      collection: 'appointments',
      overrideAccess: true,
      data: {
        client: clientUser.id,
        scheduledFor: new Date(now.getTime() - 86400000).toISOString(),
        status: 'completed',
        notes: `${MARKER} completed`,
      },
    })
  }

  const existingSets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1,
    where: { title: { equals: `${MARKER} set` } },
  })
  if (!existingSets.docs[0]) {
    await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: `${MARKER} set`,
        client: clientUser.id,
        completedAt: now.toISOString(),
        shape: 'Almond',
        length: 'Medium',
        technique: 'Gel-X',
      },
    })
  }

  const existingSms = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    limit: 1,
    where: { body: { equals: `${MARKER} staff reminder` } },
  })
  if (!existingSms.docs[0]) {
    await payload.create({
      collection: 'sms-messages',
      overrideAccess: true,
      data: {
        client: staffUser.id,
        toPhone: staffUser.phone || '+18015550190',
        kind: 'reminder',
        body: `${MARKER} staff reminder`,
        status: 'dry_run',
        sentAt: now.toISOString(),
      },
    })
    await payload.create({
      collection: 'sms-messages',
      overrideAccess: true,
      data: {
        client: clientUser.id,
        toPhone: clientUser.phone || '+18015550199',
        kind: 'invite',
        body: `${MARKER} client invite`,
        status: 'dry_run',
        sentAt: new Date(now.getTime() - 60000).toISOString(),
      },
    })
    await payload.create({
      collection: 'sms-messages',
      overrideAccess: true,
      data: {
        client: clientUser.id,
        toPhone: clientUser.phone || '+18015550199',
        kind: 'reminder',
        body: `${MARKER} client reminder`,
        status: 'sent',
        sentAt: new Date(now.getTime() - 120000).toISOString(),
      },
    })
  }

  await payload.db.destroy?.()
}

function startProdServer(env: NodeJS.ProcessEnv): ChildProcess {
  return spawn('pnpm', ['start'], {
    stdio: 'inherit',
    env: { ...env, PORT: ACTIVITY_PORT },
    detached: true,
  })
}

async function resolveBase(env: NodeJS.ProcessEnv) {
  const existing = (process.env.PLAYWRIGHT_BASE_URL || '').replace(/\/$/, '')
  if (existing) {
    await waitForAppReady(existing)
    return { base: existing, server: null as ChildProcess | null }
  }
  if (!existsSync('.next')) {
    const built = spawnSync('pnpm', ['build'], { stdio: 'inherit', env })
    if (built.status !== 0) fail('pnpm build failed before the activity link check.')
  }
  const base = `http://localhost:${ACTIVITY_PORT}`
  const server = startProdServer({ ...env, NEXT_PUBLIC_APP_URL: base, PORT: ACTIVITY_PORT })
  try {
    await waitForAppReady(base)
  } catch (error) {
    stopProcess(server)
    throw error
  }
  return { base, server }
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  await seedActivityFixtures()
  const { base, server } = await resolveBase(env)
  try {
    const token = await staffToken(base)
    const items = await loadAllActivity(base, token)
    if (!items.length) fail('Studio activity feed is empty.')
    const kinds = new Set(items.map((item) => item.kind))
    for (const kind of REQUIRED_KINDS) {
      if (!kinds.has(kind)) fail(`Activity feed is missing a ${kind} row.`)
    }
    if (!items.some((item) => item.id.startsWith('sms-'))) {
      fail('Activity feed is missing SMS invite or reminder rows.')
    }

    const hrefs = new Map<string, string>()
    for (const item of items) {
      const href = studioActivityHref(item)
      if (!href) continue
      hrefs.set(item.id, href)
      await assertHrefOk(base, token, href, item.id)
    }

    const browser = await chromium.launch()
    try {
      const context = await browser.newContext()
      await context.addCookies([
        {
          name: 'payload-token',
          value: token,
          url: base,
        },
      ])
      const page = await context.newPage()
      for (const path of ['/studio', '/studio/activity']) {
        await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' })
        const links = page.locator('a.activity-item-link')
        const count = await links.count()
        if (path === '/studio/activity' && count < 1) fail('View all activity rendered no linked rows.')
        for (let index = 0; index < count; index += 1) {
          const href = await links.nth(index).getAttribute('href')
          if (!href) fail(`Activity row on ${path} is missing href.`)
          await assertHrefOk(base, token, href, `${path}#${index}`)
          const landed = await page.goto(`${base}${href}`, { waitUntil: 'domcontentloaded' })
          if (!landed || isNotFound(landed.status(), page.url())) {
            fail(`Clicking ${href} from ${path} opened a missing page.`)
          }
          if (await page.getByText('Oops, this one chipped').count()) {
            fail(`Clicking ${href} from ${path} opened a missing page.`)
          }
          await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' })
        }
      }
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`Checked ${hrefs.size} activity links in ${seconds}s.`)
    if (Date.now() - started > 120000) fail('Activity link check exceeded 2 minutes.')
  } finally {
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
