import 'dotenv/config'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { INTEGRATION_CLIENT_EMAIL } from '../src/lib/integration-fixtures'
import {
  VERIFY_BASE_URL,
  appIsReady,
  applyVerifyEnv,
  fail,
  stopProcess,
  waitForAppReady,
} from './verify-lib'

const PORT = process.env.SET_CARD_ACTIONS_PORT || '3012'
const MARKER = 'ITEST card gap'
const MIN_GAP = 8

type GapReport = {
  title: string
  actionGap: number
  overlap: boolean
  stacked: boolean
  stackGaps: number[]
}

const FIXTURES = [
  { title: `${MARKER} notes tip`, notes: 'Soft chrome with a short note.', tipCents: 1000 },
  { title: `${MARKER} notes no tip`, notes: 'Soft chrome with a short note.', tipCents: 0 },
  { title: `${MARKER} no notes tip`, notes: '', tipCents: 1000 },
  { title: `${MARKER} no notes no tip`, notes: '', tipCents: 0 },
] as const

function startProdServer(env: NodeJS.ProcessEnv): ChildProcess {
  return spawn('pnpm', ['start'], {
    stdio: 'inherit',
    env: { ...env, PORT },
    detached: true,
  })
}

async function resolveBase(env: NodeJS.ProcessEnv) {
  const fromEnv = process.env.PLAYWRIGHT_BASE_URL?.replace(/\/$/, '')
  if (fromEnv) {
    await waitForAppReady(fromEnv)
    return { base: fromEnv, server: null as ChildProcess | null }
  }
  if (await appIsReady()) {
    return { base: VERIFY_BASE_URL, server: null as ChildProcess | null }
  }
  if (!existsSync('.next/BUILD_ID')) {
    const built = spawnSync('pnpm', ['build'], { stdio: 'inherit', env })
    if (built.status !== 0) fail('pnpm build failed before the set card action check.')
  }
  const base = `http://127.0.0.1:${PORT}`
  const server = startProdServer({ ...env, NEXT_PUBLIC_APP_URL: base, PORT })
  try {
    await waitForAppReady(base)
    return { base, server }
  } catch (error) {
    stopProcess(server)
    throw error
  }
}

async function testLoginToken(base: string, as: 'staff' | 'client') {
  const response = await fetch(`${base}/api/test/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ as }),
  })
  if (!response.ok) fail(`Test login as ${as} failed with HTTP ${response.status}.`)
  const cookies = response.headers.getSetCookie?.() || []
  const header = cookies.find((value) => value.startsWith('payload-token=')) || response.headers.get('set-cookie') || ''
  const token = header.split('payload-token=')[1]?.split(';')[0]
  if (!token) fail(`Test login as ${as} did not set payload-token.`)
  return token
}

async function seedFixtures() {
  const payload = await getPayload({ config })
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: INTEGRATION_CLIENT_EMAIL } },
  })
  const client = clients.docs[0]
  if (!client) fail('Integration client is missing. Run pnpm seed:integration.')
  const existing = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 20,
    where: { title: { contains: MARKER } },
  })
  for (const doc of existing.docs) {
    await payload.delete({ collection: 'nail-sets', id: doc.id, overrideAccess: true })
  }
  const ids: number[] = []
  for (const fixture of FIXTURES) {
    const created = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: fixture.title,
        client: client.id,
        completedAt: new Date().toISOString(),
        priceCents: 3000,
        tipCents: fixture.tipCents,
        notes: fixture.notes,
        shape: 'Almond',
        length: 'Medium',
        technique: 'Gel-X',
        featuredInLookbook: false,
        tags: ['holiday'],
      },
    })
    ids.push(created.id)
  }
  return {
    clientId: client.id,
    setIds: ids,
    async clear() {
      for (const id of ids) {
        await payload.delete({ collection: 'nail-sets', id, overrideAccess: true })
      }
      await payload.db.destroy?.()
    },
  }
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const fixtures = await seedFixtures()
  const { base, server } = await resolveBase(env)
  try {
    const token = await testLoginToken(base, 'staff')
    const browser = await chromium.launch()
    try {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        colorScheme: 'dark',
      })
      await context.addCookies([{ name: 'payload-token', value: token, url: base }])
      const page = await context.newPage()
      await page.goto(`${base}/studio/clients/${fixtures.clientId}`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Visit and nail history' }).waitFor()

      const reports: GapReport[] = []
      for (const fixture of FIXTURES) {
        const card = page.locator('article.timeline-card').filter({ hasText: fixture.title })
        await card.waitFor()
        const report = (await page.evaluate(`(() => {
          const title = ${JSON.stringify(fixture.title)};
          const node = [...document.querySelectorAll('article.timeline-card')].find((el) =>
            (el.textContent || '').includes(title),
          );
          if (!node) throw new Error('Missing card ' + title);
          const box = (el) => {
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
          };
          const venmo = [...node.querySelectorAll('button')].find((el) => (el.textContent || '').includes('Venmo QR'));
          const lookbook = [...node.querySelectorAll('button')].find((el) =>
            /Lookbook/.test(el.getAttribute('aria-label') || el.textContent || ''),
          );
          const venmoBox = box(venmo || null);
          const lookbookBox = box(lookbook || null);
          if (!venmoBox || !lookbookBox) {
            throw new Error('Missing action buttons on ' + title);
          }
          const overlap = !(
            venmoBox.bottom <= lookbookBox.top ||
            lookbookBox.bottom <= venmoBox.top ||
            venmoBox.right <= lookbookBox.left ||
            lookbookBox.right <= venmoBox.left
          );
          const stacked = venmoBox.bottom <= lookbookBox.top + 0.5 || lookbookBox.bottom <= venmoBox.top + 0.5;
          const actionGap = stacked
            ? venmoBox.top < lookbookBox.top
              ? lookbookBox.top - venmoBox.bottom
              : venmoBox.top - lookbookBox.bottom
            : venmoBox.left < lookbookBox.left
              ? lookbookBox.left - venmoBox.right
              : venmoBox.left - lookbookBox.right;
          const notes = [...node.querySelectorAll('p')].find((el) => !el.classList.contains('meta')) || null;
          const blocks = [
            node.querySelector('h3'),
            ...node.querySelectorAll('p.meta'),
            notes,
            venmo ? venmo.parentElement || venmo : null,
            node.querySelector('.tag-row'),
          ]
            .map((el) => box(el))
            .filter(Boolean)
            .sort((a, b) => a.top - b.top);
          const stackGaps = [];
          for (let index = 1; index < blocks.length; index += 1) {
            const prev = blocks[index - 1];
            const next = blocks[index];
            if (!prev || !next) continue;
            if (next.top + 0.5 >= prev.bottom) stackGaps.push(next.top - prev.bottom);
          }
          return { title, actionGap, overlap, stacked, stackGaps };
        })()`)) as GapReport
        reports.push(report)
      }

      for (const report of reports) {
        if (report.overlap) fail(`${report.title} action buttons overlap.`)
        if (report.actionGap < MIN_GAP) {
          fail(`${report.title} action button gap is ${report.actionGap.toFixed(1)}px.`)
        }
        for (const gap of report.stackGaps) {
          if (gap < MIN_GAP) fail(`${report.title} stack gap is ${gap.toFixed(1)}px.`)
        }
      }

      const firstSetId = fixtures.setIds[0]
      if (firstSetId) {
        await page.goto(`${base}/studio/sets/${firstSetId}`, { waitUntil: 'domcontentloaded' })
        await page.getByRole('button', { name: 'Venmo QR' }).waitFor()
        await page.goto(`${base}/studio/clients/${fixtures.clientId}/preview`, { waitUntil: 'domcontentloaded' })
        if (await page.getByRole('button', { name: 'Venmo QR' }).count()) {
          fail('Client preview showed a Venmo QR button.')
        }
      }

      const clientContext = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        colorScheme: 'dark',
      })
      const clientToken = await testLoginToken(base, 'client')
      await clientContext.addCookies([{ name: 'payload-token', value: clientToken, url: base }])
      const clientPage = await clientContext.newPage()
      await clientPage.goto(`${base}/my-nails`, { waitUntil: 'domcontentloaded' })
      if (await clientPage.getByRole('button', { name: 'Venmo QR' }).count()) {
        fail('Client view showed a Venmo QR button.')
      }
      await clientContext.close()
      await context.close()
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`verify:set-card-actions finished in ${seconds}s`)
    if (Date.now() - started > 120_000) fail('verify:set-card-actions took longer than 2 minutes.')
  } finally {
    await fixtures.clear()
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
