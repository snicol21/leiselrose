import 'dotenv/config'
import { spawn } from 'node:child_process'
import type { Browser, BrowserContext } from '@playwright/test'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { applyVerifyEnv, fail, launchWebkit, staffStoragePath, clientStoragePath } from './verify-lib'

const STEP_MS = 8_000
const PORT = 3011
const BASE = `http://localhost:${PORT}`

type Block = { top: number; bottom: number; left: number; right: number }

async function measure(page: import('@playwright/test').Page, rootSelector: string) {
  return page.evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(rootSelector)});
    if (!root) return { blocks: [], marks: {} };
    const visible = (node) => {
      const rect = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') return null;
      if (rect.width < 2 || rect.height < 2) return null;
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
    };
    const blocks = [...root.querySelectorAll('h1, .lede, .btn, .chip, .skeleton-block, .skeleton-copy, .skeleton-btn-mirror, .page-title, .kicker')]
      .map(visible)
      .filter(Boolean);
    const mark = (query) => {
      const node = root.querySelector(query);
      const box = node ? visible(node) : null;
      return box ? box.top : null;
    };
    const marks = {};
    const title = mark('h1, .page-title, .skeleton-title');
    const lede = mark('.lede');
    const card = mark('.card, .sms-card, .panel, .skeleton-set-card, .auth-card');
    const box = (query) => {
      const node = root.querySelector(query);
      return node ? visible(node) : null;
    };
    const titleBox = box('h1, .page-title, .skeleton-title');
    const ledeBox = box('.lede');
    const nextBox = box('.btn, .chip, .skeleton-input, .card, .panel, .auth-card');
    if (title != null) marks.title = title;
    if (lede != null) marks.lede = lede;
    if (card != null) marks.card = card;
    if (titleBox && ledeBox) marks.titleLedeGap = ledeBox.top - titleBox.bottom;
    if (ledeBox && nextBox) marks.ledeNextGap = nextBox.top - ledeBox.bottom;
    return { blocks, marks };
  })()`) as Promise<{ blocks: Block[]; marks: Record<string, number> }>
}

async function serverReady() {
  try {
    const response = await fetch(`${BASE}/`)
    return response.ok
  } catch {
    return false
  }
}

async function startProduction(env: NodeJS.ProcessEnv) {
  if (await serverReady()) return null
  const child = spawn('pnpm', ['start'], {
    cwd: process.cwd(),
    env: { ...process.env, ...env, PORT: String(PORT) },
    stdio: 'ignore',
  })
  const started = Date.now()
  while (Date.now() - started < 30_000) {
    if (await serverReady()) return child
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  child.kill()
  fail('Production server for the skeleton check did not start.')
}

async function checkRoute(
  page: import('@playwright/test').Page,
  route: string,
  start: string,
) {
  await page.goto(`${BASE}${start}`, { waitUntil: 'domcontentloaded' })
  await page.locator('.site-main').waitFor({ timeout: STEP_MS })
  await page.waitForTimeout(200)
  if (route.startsWith('/studio/') && ['/studio/earnings', '/studio/admins', '/studio/sms', '/studio/sms/test', '/studio/activity'].includes(route)) {
    const more = page.getByRole('button', { name: 'More' })
    if (await more.count()) await more.click()
  }
  const link = page.locator(`a[href="${route}"], a[href^="${route}?"], a[href^="${route}#"]`).first()
  if ((await link.count()) === 0) fail(`No link to ${route} from ${start}.`)
  await page.waitForFunction(() => {
    const anchor = document.querySelector('a[data-nav-link]')
    if (!anchor) return false
    return Object.keys(anchor).some((key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'))
  }, { timeout: STEP_MS })
  await link.evaluate((node) => {
    if (node instanceof HTMLElement) node.click()
  })
  await page.locator('.route-pending-skeleton').waitFor({ timeout: STEP_MS })
  const skeleton = await measure(page, '.route-pending-skeleton')
  await page.locator('.route-pending-skeleton').waitFor({ state: 'detached', timeout: STEP_MS })
  await page.waitForFunction(() => !document.querySelector('.site-main.is-route-pending'))
  const loaded = await measure(page, '.page-enter')
  if (skeleton.blocks.length < 2 || loaded.blocks.length < 2) {
    fail(`${route} skeleton or loaded page had too few main blocks.`)
  }
  for (const key of ['titleLedeGap', 'ledeNextGap'] as const) {
    const skeletonGap = skeleton.marks[key]
    const loadedGap = loaded.marks[key]
    if (skeletonGap == null || loadedGap == null) continue
    if (loadedGap >= 4 && skeletonGap < 4) {
      fail(`${route} skeleton blocks touch where the loaded page has gaps.`)
    }
  }
  for (const key of ['title', 'lede', 'card'] as const) {
    const skeletonTop = skeleton.marks[key]
    const loadedTop = loaded.marks[key]
    if (skeletonTop == null || loadedTop == null) continue
    if (Math.abs(skeletonTop - loadedTop) > 8) {
      fail(`${route} skeleton ${key} top differs by ${Math.round(Math.abs(skeletonTop - loadedTop))}px.`)
    }
  }
  return skeleton.marks.card ?? null
}

async function checkEarningsAfterLoad(page: import('@playwright/test').Page) {
  await page.goto(`${BASE}/studio/earnings`, { waitUntil: 'domcontentloaded' })
  await page.locator('.page-enter h1').waitFor({ timeout: STEP_MS })
  await page.waitForFunction(() => {
    const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    if (sheets.some((link) => link instanceof HTMLLinkElement && link.media === 'print')) return false
    if (document.querySelector('.route-pending-skeleton, .site-main.is-route-pending, .loading-hold')) return false
    return Boolean(document.querySelector('.page-enter .stat'))
  }, { timeout: STEP_MS })
  const report = await page.evaluate(`(() => {
    const leftovers = [...document.querySelectorAll('.skeleton-block, .skeleton-screen, .skeleton-stat, .route-pending-skeleton, .loading-hold, .site-main .skeleton-copy')]
      .filter((node) => {
        const style = getComputedStyle(node);
        return style.display !== 'none' && style.visibility !== 'hidden';
      })
      .map((node) => String(node.className));
    const stats = [...document.querySelectorAll('.page-enter .stat')].map((node) => {
      const rect = node.getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
    });
    const crossings = [];
    if (stats.length === 4) {
      for (const node of document.querySelectorAll('body *')) {
        if (stats.some((_, index) => {
          const card = document.querySelectorAll('.page-enter .stat')[index];
          return card === node || card.contains(node) || node.contains(card);
        })) continue;
        const rect = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
        if (style.position === 'fixed' || style.position === 'sticky') continue;
        if (rect.width < 2 || rect.height < 2) continue;
        for (const card of stats) {
          const overlapX = rect.left < card.right - 1 && rect.right > card.left + 1;
          const overlapY = rect.top < card.bottom - 1 && rect.bottom > card.top + 1;
          if (!overlapX || !overlapY) continue;
          const crossesH = (rect.top > card.top + 1 && rect.top < card.bottom - 1) || (rect.bottom > card.top + 1 && rect.bottom < card.bottom - 1);
          const crossesV = (rect.left > card.left + 1 && rect.left < card.right - 1) || (rect.right > card.left + 1 && rect.right < card.right - 1);
          if (crossesH || crossesV) {
            crossings.push(String(node.className) || node.tagName);
          }
        }
      }
    }
    return { leftovers, statCount: stats.length, crossings };
  })()`) as { leftovers: string[]; statCount: number; crossings: string[] }
  if (report.statCount !== 4) fail(`/studio/earnings loaded ${report.statCount} stat cards, expected 4.`)
  if (report.leftovers.length) fail(`/studio/earnings still showed skeleton nodes after load: ${report.leftovers[0]}`)
  if (report.crossings.length) fail(`/studio/earnings had a box edge crossing a stat card: ${report.crossings[0]}`)
}

async function smsLogState(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const card = document.querySelector('.page-enter .sms-card')
    return {
      cards: document.querySelectorAll('.page-enter .sms-card').length,
      pager: Boolean(document.querySelector('.page-enter .sms-pager')),
      cardTop: card ? card.getBoundingClientRect().top : null,
    }
  })
}

async function openSmsLog(page: import('@playwright/test').Page, href: string) {
  await page.goto(`${BASE}${href}`, { waitUntil: 'domcontentloaded' })
  await page.locator('.page-enter .sms-card, .page-enter .empty-state').first().waitFor({ timeout: STEP_MS })
  return smsLogState(page)
}

async function findShortSmsLog(page: import('@playwright/test').Page) {
  const hrefs = ['/studio/sms', '/studio/sms?kind=invite', '/studio/sms?kind=login', '/studio/sms?kind=reminder', '/studio/sms?kind=receipt', '/studio/sms?kind=referral']
  for (const href of hrefs) {
    const state = await openSmsLog(page, href)
    if (state.cards > 0 && state.cards <= 20 && !state.pager && state.cardTop != null) {
      return { href, cards: state.cards, pager: state.pager, cardTop: state.cardTop }
    }
  }
  fail('SMS skeleton check found no short log with cards and no pager.')
}

async function ensureLongSmsLog() {
  const payload = await getPayload({ config })
  const existing = await payload.count({ collection: 'sms-messages', overrideAccess: true })
  const created: number[] = []
  const missing = Math.max(0, 21 - existing.totalDocs)
  for (let index = 0; index < missing; index += 1) {
    const doc = await payload.create({
      collection: 'sms-messages',
      overrideAccess: true,
      data: {
        toPhone: `+1555557${String(index).padStart(4, '0')}`,
        kind: 'reminder',
        body: 'Skeleton check long log text',
        status: 'dry_run',
        sentAt: new Date(Date.UTC(2026, 0, 2, 12, index)).toISOString(),
      },
    })
    created.push(doc.id)
  }
  return async () => {
    for (const id of created) {
      await payload.delete({ collection: 'sms-messages', id, overrideAccess: true })
    }
    await payload.db.destroy?.()
  }
}

async function checkSmsLogLengths(page: import('@playwright/test').Page, skeletonCardTop: number) {
  const shortLog = await findShortSmsLog(page)
  if (Math.abs(shortLog.cardTop - skeletonCardTop) > 8) {
    fail(`/studio/sms short log card top differs from the skeleton by ${Math.round(Math.abs(shortLog.cardTop - skeletonCardTop))}px.`)
  }
  const clearLongLog = await ensureLongSmsLog()
  try {
    const longLog = await openSmsLog(page, '/studio/sms')
    if (!longLog.pager || longLog.cardTop == null) fail('SMS skeleton check did not reach a paged log.')
    if (Math.abs(longLog.cardTop - skeletonCardTop) > 8) {
      fail(`/studio/sms long log card top differs from the skeleton by ${Math.round(Math.abs(longLog.cardTop - skeletonCardTop))}px.`)
    }
    if (Math.abs(longLog.cardTop - shortLog.cardTop) > 8) {
      fail(`/studio/sms first card moved by ${Math.round(Math.abs(longLog.cardTop - shortLog.cardTop))}px between a short log and a long log.`)
    }
  } finally {
    await clearLongLog()
  }
}

async function openPhoneContext(browser: Browser, storageState?: string) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
    storageState,
  })
  await context.route('**/*', async (route) => {
    const request = route.request()
    if (request.resourceType() === 'fetch' && request.url().includes('_rsc=')) {
      await new Promise((resolve) => setTimeout(resolve, 700))
    }
    await route.continue()
  })
  return context
}

async function closeContext(context: BrowserContext) {
  await context.close()
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const server = await startProduction(env)
  const browser = await launchWebkit()
  try {
    const lookbook = (await fetch(`${BASE}/api/public/lookbook`).then((res) => res.json())) as {
      sets?: Array<{ id?: number }>
    }
    const setId = lookbook.sets?.[0]?.id
    if (!setId) fail('Lookbook fixture id was missing.')

    const publicContext = await openPhoneContext(browser)
    const publicPage = await publicContext.newPage()
    await checkRoute(publicPage, '/', '/lookbook')
    await checkRoute(publicPage, '/lookbook', '/')
    await checkRoute(publicPage, `/lookbook/${setId}`, '/lookbook')
    await checkRoute(publicPage, '/about', '/')
    await checkRoute(publicPage, '/privacy', '/')
    await checkRoute(publicPage, '/login', '/')
    await closeContext(publicContext)

    const clientContext = await openPhoneContext(browser, clientStoragePath())
    const clientPage = await clientContext.newPage()
    await checkRoute(clientPage, '/my-nails', '/lookbook')
    await closeContext(clientContext)

    const staffContext = await openPhoneContext(browser, staffStoragePath())
    const staffPage = await staffContext.newPage()
    const staffRoutes = [
      '/studio',
      '/studio/sets',
      `/studio/sets/${setId}`,
      '/studio/clients',
      '/studio/activity',
      '/studio/appointments',
      '/studio/admins',
      '/studio/earnings',
      '/studio/sms',
      '/studio/sms/test',
    ]
    await staffPage.goto(`${BASE}/studio`, { waitUntil: 'networkidle' })
    for (const route of staffRoutes) {
      const start = route === '/studio' ? '/studio/sets' : '/studio'
      if (route === '/studio/sms/test') {
        const skeletonCardTop = await checkRoute(staffPage, '/studio/sms', start)
        if (skeletonCardTop == null) fail('/studio/sms skeleton card was missing.')
        await checkSmsLogLengths(staffPage, skeletonCardTop)
      }
      await checkRoute(staffPage, route, route === '/studio/sms/test' ? '/studio/sms' : start)
    }
    await checkEarningsAfterLoad(staffPage)
    await closeContext(staffContext)
  } finally {
    await browser.close()
    server?.kill()
  }
  console.log(`skeleton check finished in ${((Date.now() - started) / 1000).toFixed(1)}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
