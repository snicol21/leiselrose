import 'dotenv/config'
import { spawn } from 'node:child_process'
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

    const publicContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
    })
    await publicContext.route('**/*', async (route) => {
      const request = route.request()
      if (request.resourceType() === 'fetch' && request.url().includes('_rsc=')) {
        await new Promise((resolve) => setTimeout(resolve, 700))
      }
      await route.continue()
    })
    const publicPage = await publicContext.newPage()
    await checkRoute(publicPage, '/', '/lookbook')
    await checkRoute(publicPage, '/lookbook', '/')
    await checkRoute(publicPage, `/lookbook/${setId}`, '/lookbook')
    await checkRoute(publicPage, '/about', '/')
    await checkRoute(publicPage, '/legal', '/')
    await checkRoute(publicPage, '/login', '/')
    await publicContext.close()

    const clientContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
      storageState: clientStoragePath(),
    })
    await clientContext.route('**/*', async (route) => {
      const request = route.request()
      if (request.resourceType() === 'fetch' && request.url().includes('_rsc=')) {
        await new Promise((resolve) => setTimeout(resolve, 700))
      }
      await route.continue()
    })
    const clientPage = await clientContext.newPage()
    await checkRoute(clientPage, '/my-nails', '/lookbook')
    await clientContext.close()

    const staffContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      serviceWorkers: 'block',
      storageState: staffStoragePath(),
    })
    await staffContext.route('**/*', async (route) => {
      const request = route.request()
      if (request.resourceType() === 'fetch' && request.url().includes('_rsc=')) {
        await new Promise((resolve) => setTimeout(resolve, 700))
      }
      await route.continue()
    })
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
        await checkRoute(staffPage, '/studio/sms', start)
      }
      await checkRoute(staffPage, route, route === '/studio/sms/test' ? '/studio/sms' : start)
    }
    await staffContext.close()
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
