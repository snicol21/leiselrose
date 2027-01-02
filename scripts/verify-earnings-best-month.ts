import 'dotenv/config'
import path from 'node:path'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { STUDIO_EARNINGS_MONTH_PAGE_SIZE } from '../src/lib/analytics'
import { studioDateParts, studioMonthKey, studioWallTimeUtc } from '../src/lib/studio-time'
import { assertSafeTestDatabase } from '../src/lib/test-mode'
import {
  applyVerifyEnv,
  ensureDir,
  fail,
  launchWebkit,
  readTestLoginToken,
  resolveVerifyBase,
  screenshotPage,
  stopProcess,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.EARNINGS_BEST_MONTH_PORT || '3017'
const ARTIFACT_DIR = process.env.VERIFY_ARTIFACT_DIR
  ? process.env.VERIFY_ARTIFACT_DIR
  : '/opt/cursor/artifacts'
const FIXTURE_PREFIX = 'Best month fixture'
const OLDER_MONTH_CENTS = 9_999_00

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function monthStamp(monthsAgo: number, now = new Date()): { key: string; completedAt: string } {
  const parts = studioDateParts(now)
  if (!parts) fail('Could not read the current studio month.')
  let year = parts.year
  let month = parts.month - monthsAgo
  while (month <= 0) {
    month += 12
    year -= 1
  }
  const completedAt = studioWallTimeUtc(year, month, 15, 12, 0).toISOString()
  const key = studioMonthKey(completedAt)
  if (!key) fail(`Could not build a studio month key for ${year}-${pad(month)}.`)
  return { key, completedAt }
}

async function seedBestMonthHistory() {
  assertSafeTestDatabase('best month earnings seed')
  const payload = await getPayload({ config })
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { role: { equals: 'client' } },
  })
  const client = clients.docs[0]
  if (!client) fail('Best month check needs a seeded client.')

  const monthCount = STUDIO_EARNINGS_MONTH_PAGE_SIZE + 1
  let olderKey = ''
  for (let monthsAgo = 0; monthsAgo < monthCount; monthsAgo += 1) {
    const stamp = monthStamp(monthsAgo)
    const title = `${FIXTURE_PREFIX} ${stamp.key}`
    const priceCents = monthsAgo === STUDIO_EARNINGS_MONTH_PAGE_SIZE ? OLDER_MONTH_CENTS : 1200 + monthsAgo
    if (monthsAgo === STUDIO_EARNINGS_MONTH_PAGE_SIZE) olderKey = stamp.key
    const existing = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      limit: 1,
      where: { title: { equals: title } },
    })
    const data = {
      title,
      client: client.id,
      completedAt: stamp.completedAt,
      priceCents,
      tipCents: 0,
      featuredInLookbook: false,
      notes: 'Best month fixture. Safe to reset.',
    }
    if (existing.docs[0]) {
      await payload.update({
        collection: 'nail-sets',
        id: existing.docs[0].id,
        overrideAccess: true,
        data,
      })
    } else {
      await payload.create({
        collection: 'nail-sets',
        overrideAccess: true,
        data,
      })
    }
  }
  if (!olderKey) fail('Best month fixture did not create an older month.')
  return olderKey
}

async function waitForEarnings(page: import('@playwright/test').Page) {
  await waitForPaintedPage(page)
  await page.locator('.page-enter h1').waitFor({ timeout: 15_000 })
  await page.locator('[data-best-month-key]').waitFor({ timeout: 15_000 })
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const olderKey = await seedBestMonthHistory()
  const { base, server } = await resolveVerifyBase(
    env,
    PORT,
    'pnpm build failed before the best month check.',
  )
  const artifacts = ensureDir(ARTIFACT_DIR)
  try {
    const token = await readTestLoginToken(base, 'staff')
    const browser = await launchWebkit()
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
      serviceWorkers: 'block',
    })
    await context.addCookies([{ name: 'payload-token', value: token, url: base }])
    const page = await context.newPage()
    try {
      await page.goto(`${base}/studio/earnings`, { waitUntil: 'domcontentloaded' })
      await waitForEarnings(page)
      const firstKey = await page.locator('[data-best-month-key]').getAttribute('data-best-month-key')
      if (firstKey !== olderKey) {
        fail(`Best month was ${firstKey || 'none'} on first load, expected ${olderKey}.`)
      }
      if ((await page.locator('[data-best-month="true"]').count()) !== 0) {
        fail('A loaded month showed Best month before the older history month was on the page.')
      }
      const more = page.getByRole('button', { name: 'Show older months' })
      if ((await more.count()) === 0) fail('Show older months was missing after seeding more than 12 months.')
      await more.click()
      await page.locator(`[data-earnings-month="${olderKey}"]`).waitFor({ timeout: 15_000 })
      const laterKey = await page.locator('[data-best-month-key]').getAttribute('data-best-month-key')
      if (laterKey !== firstKey) {
        fail(`Best month changed from ${firstKey} to ${laterKey || 'none'} after loading older months.`)
      }
      const labeled = page.locator(`[data-earnings-month="${olderKey}"]`)
      if ((await labeled.getAttribute('data-best-month')) !== 'true') {
        fail('The older history month did not keep the Best month mark after it loaded.')
      }
      const label = labeled.locator('h2')
      const labelText = ((await label.innerText()) || '').replace(/\s+/g, ' ').trim()
      if (!labelText.includes('Best month')) fail(`Labeled month heading was "${labelText}".`)
      const layout = await labeled.evaluate((node) => {
        const heading = node.querySelector('h2')
        const mark = node.querySelector('[class*="bestMonthLabel"]')
        if (!(heading instanceof HTMLElement) || !(mark instanceof HTMLElement)) {
          return null
        }
        const headingBox = heading.getBoundingClientRect()
        const markStyle = getComputedStyle(mark)
        const name = heading.querySelector('span')
        const nameBox = name instanceof HTMLElement ? name.getBoundingClientRect() : headingBox
        return {
          headingHeight: headingBox.height,
          nameHeight: nameBox.height,
          fontFamily: markStyle.fontFamily,
          fontSize: markStyle.fontSize,
          color: markStyle.color,
          whiteSpace: markStyle.whiteSpace,
          headingWhiteSpace: getComputedStyle(heading).whiteSpace,
        }
      })
      if (!layout) fail('Best month label layout could not be measured.')
      if (layout.headingHeight > layout.nameHeight + 4) {
        fail(`Month heading wrapped to ${layout.headingHeight}px at 390px.`)
      }
      if (!/outfit/i.test(layout.fontFamily)) fail(`Best month font was ${layout.fontFamily}, expected Outfit.`)
      if (layout.fontSize !== '12px') fail(`Best month size was ${layout.fontSize}, expected 12px.`)
      if (layout.color !== 'rgb(244, 178, 161)') fail(`Best month color was ${layout.color}, expected #F4B2A1.`)
      if (layout.whiteSpace !== 'nowrap' || layout.headingWhiteSpace !== 'nowrap') {
        fail('Best month label or month heading could wrap at 390px.')
      }
      await labeled.scrollIntoViewIfNeeded()
      await screenshotPage(page, path.join(artifacts, 'earnings-best-month-390.png'))
    } finally {
      await context.close()
      await browser.close()
    }
  } finally {
    stopProcess(server)
  }
  const elapsed = Date.now() - started
  if (elapsed > 120_000) fail(`Best month check took ${elapsed}ms, expected under 2 minutes.`)
  console.log(`Best month check passed in ${elapsed}ms.`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
