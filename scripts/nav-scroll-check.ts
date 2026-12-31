import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import {
  VERIFY_BASE_URL,
  clientStoragePath,
  fail,
  newPhoneContext,
  staffStoragePath,
} from './verify-lib'

type AuthState = 'signed-out' | 'client' | 'staff'

type NavHit = {
  region: string
  href: string
}

type RoleResult = {
  auth: AuthState
  routes: number
  links: number
  drilldowns: number
  ms: number
}

const STEP_MS = 8_000
const ROUTE_READY_MS = 20_000
const PUBLIC_START = '/lookbook'
const STUDIO_START = '/studio/sets'

function readManifestRoutes(): string[] {
  const file = path.resolve(process.cwd(), '.next/app-path-routes-manifest.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>
  return Object.values(manifest).filter((route) => {
    if (!route.startsWith('/')) return false
    if (route.startsWith('/api')) return false
    if (route.includes('opengraph-image') || route.includes('twitter-image')) return false
    if (route.includes('[')) return false
    return true
  })
}

async function fixtureIds() {
  const lookbook = (await fetch(`${VERIFY_BASE_URL}/api/public/lookbook`).then((res) => res.json())) as {
    sets?: Array<{ id?: number }>
  }
  const setId = lookbook.sets?.[0]?.id
  if (!setId) fail('Lookbook fixture id was missing.')
  return { setId }
}

async function blockMedia(context: BrowserContext) {
  await context.route('**/*', (route) => {
    const type = route.request().resourceType()
    if (type === 'media') return route.abort()
    return route.continue()
  })
}

async function ready(page: Page) {
  await page.locator('.site-shell').waitFor({ timeout: STEP_MS })
  await page.locator('.site-main').waitFor({ timeout: STEP_MS })
  await page.waitForFunction(() => {
    const loading = document.querySelector(
      '.route-pending-skeleton, .loading-hold, .site-main.is-route-pending',
    )
    if (loading) return false
    const enter = document.querySelector('.page-enter')
    if (!(enter instanceof HTMLElement) || getComputedStyle(enter).opacity !== '1') return false
    if (!enter.querySelector('h1')) return false
    const main = document.querySelector('.site-main')
    if (!main || (main.textContent || '').trim().length <= 20) return false
    const link = document.querySelector('a[data-nav-link]')
    if (!link) return false
    return Object.keys(link).some((key) => key.startsWith('__reactFiber') || key.startsWith('__reactProps'))
  }, { timeout: ROUTE_READY_MS })
}

async function scrollY(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  }))
  return page.evaluate(() => window.scrollY)
}

async function scrollToBottom(page: Page) {
  await page.evaluate(() => {
    const max = Math.max(
      0,
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
    )
    window.scrollTo(0, max)
    window.dispatchEvent(new Event('scroll'))
  })
  return scrollY(page)
}

async function waitForRoleChrome(page: Page, auth: AuthState) {
  if (auth === 'signed-out') {
    await page.locator('.site-header a[href="/login"]').waitFor({ timeout: STEP_MS })
    await page.locator('.site-footer a[href="/login"]').waitFor({ timeout: STEP_MS })
    return
  }
  await page.locator('.site-header a[href="/my-nails"]').waitFor({ timeout: STEP_MS })
  await page.locator('.site-footer a[href="/my-nails"]').waitFor({ timeout: STEP_MS })
}

async function gotoReady(page: Page, route: string, auth: AuthState) {
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: ROUTE_READY_MS })
  await page.locator('.page-enter h1').waitFor({ timeout: ROUTE_READY_MS })
  await ready(page)
  await waitForRoleChrome(page, auth)
}

async function openDrawer(page: Page) {
  const menu = page.getByRole('button', { name: 'Menu' })
  if ((await menu.count()) === 0 || !(await menu.first().isVisible())) return false
  await menu.first().evaluate((node) => {
    if (node instanceof HTMLElement) node.click()
  })
  await page.locator('#site-menu.is-open').waitFor({ state: 'attached', timeout: STEP_MS })
  return true
}

async function openMore(page: Page) {
  const more = page.locator('.studio-nav').getByRole('button', { name: 'More' })
  if ((await more.count()) === 0 || !(await more.first().isVisible())) return false
  await more.first().evaluate((node) => {
    if (node instanceof HTMLElement) node.click()
  })
  await page.locator('.studio-more-sheet').waitFor({ timeout: STEP_MS })
  return true
}

async function collectNav(page: Page, auth: AuthState): Promise<NavHit[]> {
  await waitForRoleChrome(page, auth)
  const hits: NavHit[] = []
  const push = async (selector: string, region: string) => {
    const found = await page.locator(selector).evaluateAll((nodes, regionName) => {
      return nodes.flatMap((node) => {
        if (!(node instanceof HTMLAnchorElement)) return []
        const href = node.getAttribute('href') || ''
        if (!href.startsWith('/')) return []
        return [{ region: regionName, href }]
      })
    }, region)
    hits.push(...found)
  }
  await push('.site-header a[href]', 'header')
  await push('.site-footer a[href]', 'footer')
  if (auth !== 'signed-out') {
    if (await openDrawer(page)) {
      await push('#site-menu a[href]', 'drawer')
      await page.keyboard.press('Escape')
    }
  }
  if (auth === 'staff') {
    await gotoReady(page, STUDIO_START, auth)
    await push('.studio-nav-links-mobile a[href]', 'studio-tabs')
    if (await openMore(page)) {
      await push('.studio-more-sheet a[href]', 'studio-more')
      await page.keyboard.press('Escape')
    }
  }
  const unique = new Map<string, NavHit>()
  for (const hit of hits) {
    const key = hit.region === 'drawer' || hit.region === 'studio-more' ? `${hit.region}:${hit.href}` : hit.href
    if (!unique.has(key)) unique.set(key, hit)
  }
  return [...unique.values()]
}

function startFor(auth: AuthState, hit: NavHit) {
  if (hit.region === 'studio-tabs' || hit.region === 'studio-more') return STUDIO_START
  if (hit.region === 'drawer') return PUBLIC_START
  return auth === 'staff' ? STUDIO_START : PUBLIC_START
}

async function tapHit(page: Page, auth: AuthState, hit: NavHit) {
  const start = startFor(auth, hit)
  await gotoReady(page, start, auth)
  const before = await scrollToBottom(page)
  if (before < 40) fail(`${auth} ${start} was too short to scroll before tapping ${hit.href}`)
  if (hit.region === 'drawer') await openDrawer(page)
  if (hit.region === 'studio-more') await openMore(page)
  const selector =
    hit.region === 'drawer'
      ? `#site-menu a[href="${hit.href}"]`
      : hit.region === 'studio-more'
        ? `.studio-more-sheet a[href="${hit.href}"]`
        : hit.region === 'studio-tabs'
          ? `.studio-nav-links-mobile a[href="${hit.href}"]`
          : hit.region === 'footer'
            ? `.site-footer a[href="${hit.href}"]`
            : `.site-header a[href="${hit.href}"]`
  const link = page.locator(selector).first()
  try {
    await link.waitFor({ state: 'attached', timeout: STEP_MS })
  } catch {
    const found = await page.locator('a[data-nav-link][href]').evaluateAll((nodes) =>
      nodes.map((node) => (node instanceof HTMLAnchorElement ? node.getAttribute('href') || '' : '')),
    )
    fail(`${auth} ${hit.region} ${hit.href} was missing on ${page.url()}: ${found.join(', ')}`)
  }
  await link.evaluate((node) => {
    if (node instanceof HTMLElement) node.click()
  })
  const dest = new URL(hit.href, VERIFY_BASE_URL)
  if (dest.hash) {
    await page.waitForFunction((hash) => window.location.hash === hash, dest.hash, { timeout: STEP_MS })
    return
  }
  await page.waitForURL((url) => url.pathname === dest.pathname, { timeout: STEP_MS })
  await ready(page)
  await waitForRoleChrome(page, auth)
  try {
    await expect.poll(() => scrollY(page), { timeout: STEP_MS }).toBeLessThanOrEqual(8)
  } catch {
    fail(`${auth} ${hit.region} ${hit.href} landed at scrollY ${await scrollY(page)}`)
  }
}

async function openDetailFromList(
  page: Page,
  auth: AuthState,
  listPath: string,
  linkSelector: string,
  label: string,
) {
  const link = page.locator(linkSelector).first()
  await link.waitFor({ timeout: STEP_MS })
  const href = await link.getAttribute('href')
  if (!href) fail(`${label} link missing`)
  await link.evaluate((node) => {
    if (node instanceof HTMLElement) node.click()
  })
  await page.waitForURL((url) => url.pathname !== listPath, { timeout: STEP_MS })
  await ready(page)
  await waitForRoleChrome(page, auth)
  try {
    await expect.poll(() => scrollY(page), { timeout: STEP_MS }).toBeLessThanOrEqual(8)
  } catch {
    fail(`${label} opened at scrollY ${await scrollY(page)}`)
  }
}

async function returnToList(page: Page, auth: AuthState, listPath: string) {
  await page.goBack()
  await page.waitForURL((url) => url.pathname === listPath, { timeout: STEP_MS })
  await ready(page)
  await waitForRoleChrome(page, auth)
}

async function restoreBack(page: Page, auth: AuthState, listPath: string, linkSelector: string, label: string) {
  await gotoReady(page, listPath, auth)
  const bottom = await scrollToBottom(page)
  if (bottom < 40) fail(`${label} could not scroll`)
  const saved = await scrollY(page)
  await openDetailFromList(page, auth, listPath, linkSelector, label)
  await returnToList(page, auth, listPath)
  try {
    await expect.poll(() => scrollY(page), { timeout: STEP_MS }).toBeGreaterThan(saved - 120)
  } catch {
    fail(`${label} restored ${await scrollY(page)}, expected about ${saved}`)
  }
  await openDetailFromList(page, auth, listPath, linkSelector, `${label} second visit`)
  await returnToList(page, auth, listPath)
}

async function runRole(browser: Browser, auth: AuthState, routes: string[]): Promise<RoleResult> {
  const started = Date.now()
  const storageState =
    auth === 'staff' ? staffStoragePath() : auth === 'client' ? clientStoragePath() : undefined
  const context = await newPhoneContext(browser, { standalone: true, storageState })
  await blockMedia(context)
  const page = await context.newPage()
  page.setDefaultTimeout(STEP_MS)
  try {
    const visibleRoutes = routes.filter((route) => {
      if (auth === 'signed-out') return !route.startsWith('/studio') && route !== '/my-nails'
      if (auth === 'client') return !route.startsWith('/studio') && route !== '/login'
      return route !== '/login'
    })
    await gotoReady(page, PUBLIC_START, auth)
    const nav = await collectNav(page, auth)
    if (auth === 'signed-out' && (await page.getByRole('button', { name: 'Menu' }).count()) > 0) {
      fail('Signed-out pages should not show the hamburger menu.')
    }
    if (auth === 'client' && !nav.some((hit) => hit.region === 'header')) {
      fail('Client nav collection found no header links.')
    }
    if (auth === 'staff' && !nav.some((hit) => hit.region === 'drawer' && hit.href === '/studio')) {
      fail('Staff hamburger did not expose Studio.')
    }
    if (auth === 'staff' && !nav.some((hit) => hit.region === 'studio-more')) {
      fail('Staff More sheet exposed no links.')
    }
    for (const hit of nav) await tapHit(page, auth, hit)

    let drilldowns = 0
    if (auth !== 'client') {
      await restoreBack(page, auth, '/lookbook', '.lookbook-grid a[href^="/lookbook/"]', 'lookbook to set')
      drilldowns += 1
    }
    if (auth === 'staff') {
      await restoreBack(page, auth, '/studio/clients', 'a.client-history-link[href^="/studio/clients/"]', 'clients to client')
      await restoreBack(page, auth, '/studio/sets', 'a[href^="/studio/sets/"]:not([href$="/new"])', 'sets to set')
      drilldowns += 2
      await gotoReady(page, '/studio/clients', auth)
      const clientHref = await page.locator('a.client-history-link[href^="/studio/clients/"]').first().getAttribute('href')
      if (clientHref) {
        await gotoReady(page, clientHref, auth)
        const edit = page.locator('a[href^="/studio/sets/"]:not([href$="/new"])').first()
        if ((await edit.count()) > 0) {
          await restoreBack(page, auth, clientHref, 'a[href^="/studio/sets/"]:not([href$="/new"])', 'client to edit')
          drilldowns += 1
        }
      }
    }
    return { auth, routes: visibleRoutes.length, links: nav.length, drilldowns, ms: Date.now() - started }
  } finally {
    await context.close()
  }
}

async function assertNavigationLoadingOwner(browser: Browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'dark',
    serviceWorkers: 'block',
    storageState: staffStoragePath(),
  })
  await blockMedia(context)
  const page = await context.newPage()
  page.setDefaultTimeout(STEP_MS)
  try {
    await context.route('**/*', async (route) => {
      const request = route.request()
      const url = request.url()
      if (
        (request.resourceType() === 'fetch' || request.resourceType() === 'document') &&
        url.includes('/studio') &&
        !url.includes('/studio/')
      ) {
        await new Promise((resolve) => setTimeout(resolve, 2500))
      }
      await route.continue()
    })
    await gotoReady(page, '/lookbook', 'staff')
    await page.evaluate(`(() => {
      window.__navLoadFrames = [];
      const visible = (el) => {
        if (!el) return false;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const snap = () => {
        const enter = document.querySelector('.page-enter');
        const skeletons = [
          document.querySelector('.route-pending-skeleton'),
          document.querySelector('.loading-hold'),
          document.querySelector('.delayed-loading.is-visible'),
        ].filter(visible);
        const enterVisible = visible(enter);
        const frame = {
          path: location.pathname,
          skeletons: skeletons.length,
          label: skeletons[0] ? (skeletons[0].textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 80) : '',
          enterVisible,
          enterText: enterVisible ? (enter.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 48) : '',
        };
        const prev = window.__navLoadFrames[window.__navLoadFrames.length - 1];
        if (!prev || JSON.stringify(prev) !== JSON.stringify(frame)) window.__navLoadFrames.push(frame);
      };
      new MutationObserver(snap).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
      });
      const started = performance.now();
      const tick = () => {
        snap();
        if (performance.now() - started < 4000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })()`)
    const menu = page.getByRole('button', { name: 'Menu' })
    await menu.evaluate((node) => {
      if (node instanceof HTMLElement) node.click()
    })
    await page.locator('#site-menu a[href="/studio"]').evaluate((node) => {
      if (node instanceof HTMLElement) node.click()
    })
    await page.waitForURL((url) => url.pathname === '/studio', { timeout: STEP_MS })
    await ready(page)
    await page.waitForTimeout(900)
    const frames = await page.evaluate(() => {
      const recorded = (window as Window & {
        __navLoadFrames?: Array<{
          path: string
          skeletons: number
          label: string
          enterVisible: boolean
          enterText: string
        }>
      }).__navLoadFrames
      return recorded ?? []
    })
    let sawOldPage = false
    let oldPageHidden = false
    let skeletonEpisodes = 0
    let skeletonVisible = false
    for (const frame of frames) {
      if (frame.skeletons > 1) fail('Navigation showed more than one skeleton at once.')
      if (frame.skeletons > 0 && !skeletonVisible) skeletonEpisodes += 1
      skeletonVisible = frame.skeletons > 0
      if (frame.skeletons > 0 && !frame.label.includes('Loading studio home')) {
        fail(`Navigation skeleton did not match Studio home: ${frame.label}`)
      }
      if (frame.enterVisible && frame.enterText.includes('Finished sets')) {
        if (oldPageHidden) fail('Lookbook reappeared after it was hidden during navigation.')
        sawOldPage = true
      }
      if (sawOldPage && (!frame.enterVisible || !frame.enterText.includes('Finished sets'))) {
        oldPageHidden = true
      }
    }
    if (skeletonEpisodes > 1) fail(`Navigation showed ${skeletonEpisodes} skeleton episodes.`)
    if (skeletonEpisodes < 1) {
      fail(`Slow Studio navigation did not show the destination skeleton. ${JSON.stringify(frames)}`)
    }
  } finally {
    await context.close()
  }
}

export async function runNavScrollCheck(browser: Browser) {
  const started = Date.now()
  const { setId } = await fixtureIds()
  const staticRoutes = readManifestRoutes()
  const routes = [
    ...staticRoutes,
    `/lookbook/${setId}`,
    `/sets/${setId}`,
    `/studio/sets/${setId}`,
  ]
  await assertNavigationLoadingOwner(browser)
  const results = await Promise.all(
    (['signed-out', 'client', 'staff'] as AuthState[]).map((auth) => runRole(browser, auth, routes)),
  )
  const ms = Date.now() - started
  for (const result of results) {
    console.log(
      `nav-scroll ${result.auth}: ${result.routes} routes, ${result.links} links, ${result.drilldowns} drill-downs, ${result.ms}ms`,
    )
  }
  console.log(`nav-scroll total ${ms}ms`)
  return {
    routes: results.reduce((sum, result) => sum + result.routes, 0),
    links: results.reduce((sum, result) => sum + result.links, 0),
    drilldowns: results.reduce((sum, result) => sum + result.drilldowns, 0),
    ms,
  }
}
