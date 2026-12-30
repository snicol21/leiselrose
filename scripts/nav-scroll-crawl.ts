import { expect, type Browser, type Page } from '@playwright/test'
import {
  VERIFY_BASE_URL,
  clientStoragePath,
  emulateStandalone,
  fail,
  newPhoneContext,
  staffStoragePath,
} from './verify-lib'

export type NavScrollCrawlCounts = {
  routes: number
  links: number
  drilldowns: number
}

type AuthState = 'signed-out' | 'client' | 'staff'

type NavHit = {
  region: string
  href: string
  name: string
}

const AUTH_STATES: AuthState[] = (process.env.NAV_SCROLL_AUTH
  ? process.env.NAV_SCROLL_AUTH.split(',').map((value) => value.trim())
  : ['signed-out', 'client', 'staff']
).filter((value): value is AuthState => value === 'signed-out' || value === 'client' || value === 'staff')
const START_PATHS: Record<AuthState, string[]> = {
  'signed-out': ['/'],
  client: ['/', '/my-nails'],
  staff: ['/', '/studio'],
}

function sameOriginPath(href: string, baseURL: string): string | null {
  try {
    const url = new URL(href, baseURL)
    const base = new URL(baseURL)
    if (url.origin !== base.origin) return null
    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/api')) return null
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return null
  }
}

function routeKey(path: string): string {
  const url = new URL(path, 'http://localhost')
  return url.pathname
}

function sampleRouteKey(path: string): string {
  return routeKey(path)
    .replace(/\/\d+/g, '/:id')
    .replace(/\/[0-9a-f-]{16,}/gi, '/:token')
    .replace(/^\/refer\/[^/]+/, '/refer/:code')
    .replace(/^\/invite\/[^/]+/, '/invite/:token')
    .replace(/^\/receipt\/[^/]+/, '/receipt/:token')
    .replace(/^\/sets\/[^/]+/, '/sets/:id')
}

function drilldownPattern(fromPath: string, toPath: string): string {
  return `${sampleRouteKey(fromPath)} -> ${sampleRouteKey(toPath)}`
}

async function gotoPath(page: Page, url: string) {
  try {
    return await page.goto(url, { waitUntil: 'domcontentloaded' })
  } catch {
    return page.goto(url, { waitUntil: 'domcontentloaded' })
  }
}

function sourcePathFor(auth: AuthState, href: string, region: string): string {
  const dest = routeKey(href)
  if (region === 'studio-more' || region === 'studio-tabs') return dest === '/studio' ? '/studio/sets' : '/studio'
  if (region === 'drawer') return dest === '/lookbook' ? '/' : '/lookbook'
  if (dest === '/') return '/lookbook'
  if (auth === 'staff' && dest.startsWith('/studio')) return '/studio'
  return '/'
}

async function painted(page: Page) {
  await page.locator('.site-shell').waitFor({ timeout: 15_000 })
  await page.locator('.site-header a[data-nav-link]').first().waitFor({ timeout: 10_000 })
  await page.waitForFunction(() => {
    const pending = document.querySelector('.route-pending-skeleton, .site-main.is-route-pending')
    return !pending
  }, { timeout: 5_000 })
  await page.evaluate(() => {
    document.querySelectorAll('nextjs-portal').forEach((node) => {
      if (node instanceof HTMLElement) {
        node.style.setProperty('display', 'none', 'important')
        node.style.setProperty('pointer-events', 'none', 'important')
      }
    })
  })
}

async function scrollPage(page: Page): Promise<number> {
  return page.evaluate(() => {
    const max = Math.max(
      0,
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
    )
    const top = Math.min(max, Math.max(240, Math.floor(window.innerHeight * 0.8)))
    window.scrollTo(0, top)
    return window.scrollY
  })
}

async function expectTop(page: Page, label: string) {
  try {
    await expect.poll(async () => page.evaluate(() => window.scrollY), { timeout: 8_000 }).toBeLessThan(8)
  } catch {
    const y = await page.evaluate(() => window.scrollY)
    fail(`${label} landed at scrollY ${y}`)
  }
}

async function openDrawerIfPresent(page: Page): Promise<boolean> {
  const menu = page.getByRole('button', { name: 'Menu' })
  try {
    await menu.first().waitFor({ state: 'visible', timeout: 3_000 })
  } catch {
    return false
  }
  if (await page.locator('#site-menu.is-open').count()) return true
  await menu.first().click()
  try {
    await page.locator('#site-menu.is-open').waitFor({ timeout: 5_000 })
    return true
  } catch {
    await menu.first().click()
    await page.locator('#site-menu.is-open').waitFor({ timeout: 5_000 })
    return true
  }
}

async function openMoreIfPresent(page: Page): Promise<boolean> {
  const more = page.locator('.studio-nav').getByRole('button', { name: 'More' })
  if ((await more.count()) === 0) return false
  if (!(await more.first().isVisible())) return false
  await more.first().click()
  await page.locator('.studio-more-sheet').waitFor({ timeout: 5_000 })
  return true
}

async function collectVisibleNavLinks(page: Page, selector: string, region: string): Promise<NavHit[]> {
  return page.locator(selector).evaluateAll((nodes, regionName) => {
    const hits: Array<{ region: string; href: string; name: string }> = []
    for (const node of nodes) {
      if (!(node instanceof HTMLAnchorElement)) continue
      const style = window.getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      const box = node.getBoundingClientRect()
      if (box.width < 2 || box.height < 2) continue
      const href = node.getAttribute('href') || ''
      if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) continue
      hits.push({
        region: regionName,
        href,
        name: (node.getAttribute('aria-label') || node.textContent || href).trim(),
      })
    }
    return hits
  }, region)
}

async function collectRouteNavLinks(page: Page): Promise<NavHit[]> {
  const hits: NavHit[] = []
  hits.push(...(await collectVisibleNavLinks(page, '.site-header a[href]', 'header')))
  hits.push(...(await collectVisibleNavLinks(page, '.site-footer a[href]', 'footer')))
  hits.push(...(await collectVisibleNavLinks(page, '.studio-nav a[href]', 'studio-tabs')))
  if (await openDrawerIfPresent(page)) {
    hits.push(...(await collectVisibleNavLinks(page, '#site-menu a[href]', 'drawer')))
    await page.keyboard.press('Escape')
  }
  if (await openMoreIfPresent(page)) {
    hits.push(...(await collectVisibleNavLinks(page, '.studio-more-sheet a[href]', 'studio-more')))
    await page.keyboard.press('Escape')
  }
  return hits
}

async function discoverRoutes(page: Page, auth: AuthState, baseURL: string): Promise<string[]> {
  const queue = [...START_PATHS[auth]]
  const seen = new Set<string>()
  const seenSamples = new Set<string>()
  while (queue.length) {
    const next = queue.shift()
    if (!next) break
    const key = routeKey(next)
    if (seen.has(key)) continue
    seen.add(key)
    seenSamples.add(sampleRouteKey(key))
    const response = await gotoPath(page, `${baseURL}${next}`)
    if (!response || response.status() >= 400) continue
    await painted(page)
    const landed = new URL(page.url())
    if (landed.origin !== new URL(baseURL).origin) continue
    seen.add(landed.pathname)
    const hrefs = await page.locator('a[href]').evaluateAll((nodes) =>
      nodes.map((node) => (node instanceof HTMLAnchorElement ? node.getAttribute('href') || '' : '')),
    )
    for (const href of hrefs) {
      const path = sameOriginPath(href, baseURL)
      if (!path) continue
      const discovered = routeKey(path)
      const sample = sampleRouteKey(discovered)
      if (!seen.has(discovered) && !seenSamples.has(sample)) {
        seenSamples.add(sample)
        queue.push(discovered)
      }
    }
  }
  console.log(`nav-scroll ${auth}: found ${seen.size} routes`)
  return [...seen].filter((path) => path !== '/offline.html')
}

async function findVisibleNavLink(page: Page, hit: NavHit) {
  const selectors =
    hit.region === 'drawer'
      ? ['#site-menu.is-open a[href]']
      : hit.region === 'studio-more'
        ? ['.studio-more-sheet a[href]']
        : [
            '.site-header a[href]',
            '.site-footer a[href]',
            '.studio-nav a[href]',
            '#site-menu.is-open a[href]',
            '.studio-more-sheet a[href]',
          ]
  for (const selector of selectors) {
    const locator = page.locator(selector)
    const count = await locator.count()
    for (let index = 0; index < count; index += 1) {
      const candidate = locator.nth(index)
      const href = await candidate.getAttribute('href')
      if (href === hit.href && (await candidate.isVisible())) return candidate
    }
  }
  return null
}

async function tapNavHit(page: Page, hit: NavHit, baseURL: string) {
  if (hit.region === 'drawer') await openDrawerIfPresent(page)
  if (hit.region === 'studio-more') await openMoreIfPresent(page)
  let target = await findVisibleNavLink(page, hit)
  if (!target && (await openDrawerIfPresent(page))) {
    target = await findVisibleNavLink(page, { ...hit, region: 'drawer' })
  }
  if (!target && (await openMoreIfPresent(page))) {
    target = await findVisibleNavLink(page, { ...hit, region: 'studio-more' })
  }
  if (!target) {
    target = await findVisibleNavLink(page, { ...hit, region: 'header' })
  }
  if (!target) fail(`Missing visible nav link ${hit.href}`)
  const before = page.url()
  const inOverlay = await target.evaluate((node) =>
    Boolean(node instanceof Element && node.closest('#site-menu, .studio-more-sheet')),
  )
  if (inOverlay) {
    await target.evaluate((node) => {
      if (node instanceof HTMLElement) node.click()
    })
  } else {
    await target.click()
  }
  const dest = sameOriginPath(hit.href, baseURL) || hit.href
  const destUrl = new URL(dest, baseURL)
  if (destUrl.hash) {
    await page.waitForFunction((hash) => window.location.hash === hash, destUrl.hash, { timeout: 8_000 })
    return
  }
  await page.waitForURL((url) => url.pathname === destUrl.pathname, { timeout: 10_000 })
  await painted(page)
  const current = new URL(page.url())
  const previous = new URL(before)
  const sameTarget =
    current.pathname === previous.pathname && current.search === previous.search && destUrl.pathname === previous.pathname
  if (sameTarget) {
    await expectTop(page, `${hit.region} ${hit.name} tap-to-top`)
    return
  }
  await expectTop(page, `${hit.region} ${hit.name} -> ${destUrl.pathname}`)
}

async function collectDrilldowns(page: Page, baseURL: string): Promise<Array<{ href: string; name: string }>> {
  return page.locator('.site-main a[href]').evaluateAll((nodes, origin) => {
    const hits: Array<{ href: string; name: string }> = []
    for (const node of nodes) {
      if (!(node instanceof HTMLAnchorElement)) continue
      if (node.closest('.site-header, .site-footer, .studio-nav, .studio-more, #site-menu')) continue
      const href = node.getAttribute('href') || ''
      try {
        const url = new URL(href, origin)
        if (url.origin !== new URL(origin).origin) continue
        if (url.pathname === window.location.pathname) continue
        hits.push({
          href: `${url.pathname}${url.search}`,
          name: (node.getAttribute('aria-label') || node.textContent || href).trim(),
        })
      } catch {
        continue
      }
    }
    return hits
  }, baseURL)
}

async function assertBackRestore(page: Page, fromPath: string, href: string, mode: 'history' | 'floating') {
  await gotoPath(page, `${VERIFY_BASE_URL}${fromPath}`)
  await painted(page)
  const scrolled = await scrollPage(page)
  if (scrolled < 80) return false
  const links = page.locator('.site-main a[href]')
  const count = await links.count()
  let clicked = false
  for (let index = 0; index < count; index += 1) {
    const candidate = links.nth(index)
    const candidateHref = await candidate.getAttribute('href')
    if (!candidateHref) continue
    const resolved = sameOriginPath(candidateHref, VERIFY_BASE_URL)
    if (resolved === href || candidateHref === href) {
      await candidate.evaluate((node) => {
        if (node instanceof HTMLElement) node.click()
      })
      clicked = true
      break
    }
  }
  if (!clicked) return false
  const destPath = routeKey(href)
  try {
    await page.waitForURL((url) => url.pathname === destPath, { timeout: 10_000 })
  } catch {
    return false
  }
  await painted(page)
  const saved = await page.evaluate((path) => {
    const raw = sessionStorage.getItem(`lr-route-scroll:${path}`)
    const parsed = raw == null ? 0 : Number(raw)
    return Number.isFinite(parsed) ? parsed : 0
  }, routeKey(fromPath))
  if (saved < 80) return false
  if (mode === 'history') {
    await page.goBack()
  } else {
    const back = page.getByRole('button', { name: 'Go back' })
    await back.waitFor({ timeout: 8_000 })
    await back.click({ force: true })
  }
  await page.waitForURL((url) => url.pathname === routeKey(fromPath), { timeout: 10_000 })
  await painted(page)
  console.log(
    `nav-scroll restore ${mode} ${fromPath} <- ${href} saved=${saved} y=${await page.evaluate(() => window.scrollY)} url=${page.url()}`,
  )
  try {
    await expect
      .poll(async () => page.evaluate(() => window.scrollY), { timeout: 8_000 })
      .toBeGreaterThan(saved - 80)
  } catch {
    const restored = await page.evaluate(() => window.scrollY)
    fail(`${mode} back to ${fromPath} from ${href} restored ${restored}, expected about ${saved}`)
  }
  const restored = await page.evaluate(() => window.scrollY)
  if (restored + 80 < saved) {
    fail(`${mode} back to ${fromPath} from ${href} restored ${restored}, expected about ${saved}`)
  }
  return true
}

async function crawlAuth(page: Page, auth: AuthState, baseURL: string): Promise<NavScrollCrawlCounts> {
  const routes = await discoverRoutes(page, auth, baseURL)
  console.log(`nav-scroll ${auth}: discovered ${routes.length} routes`)
  const uniqueHits = new Map<string, NavHit>()
  const seenDrilldowns = new Set<string>()
  let drilldowns = 0

  for (const route of routes) {
    const response = await gotoPath(page, `${baseURL}${route}`)
    if (!response || response.status() >= 400) continue
    await painted(page)
    if (new URL(page.url()).pathname !== route && route !== '/') continue
    for (const hit of await collectRouteNavLinks(page)) {
      const key = hit.region === 'drawer' || hit.region === 'studio-more' ? `${hit.region}:${hit.href}` : hit.href
      if (!uniqueHits.has(key)) uniqueHits.set(key, hit)
    }
    const drills = await collectDrilldowns(page, baseURL)
    for (const drill of drills) {
      const pattern = drilldownPattern(route, drill.href)
      if (seenDrilldowns.has(pattern)) continue
      seenDrilldowns.add(pattern)
      const historyOk = await assertBackRestore(page, route, drill.href, 'history')
      if (historyOk) drilldowns += 1
      const floatingVisible = await page.evaluate(() => {
        const button = document.querySelector('.floating-back')
        return button instanceof HTMLElement && getComputedStyle(button).display !== 'none'
      })
      if (floatingVisible) await assertBackRestore(page, route, drill.href, 'floating')
    }
  }

  let links = 0
  for (const hit of uniqueHits.values()) {
    const source = sourcePathFor(auth, hit.href, hit.region)
    await gotoPath(page, `${baseURL}${source}`)
    await painted(page)
    await scrollPage(page)
    await tapNavHit(page, hit, baseURL)
    links += 1

    const dest = sameOriginPath(hit.href, baseURL)
    if (!dest || dest.includes('#')) continue
    await gotoPath(page, `${baseURL}${routeKey(dest)}`)
    await painted(page)
    if (new URL(page.url()).pathname !== routeKey(dest)) continue
    await scrollPage(page)
    await tapNavHit(page, hit, baseURL)
  }

  const menuProbe = await gotoPath(page, `${baseURL}${auth === 'staff' ? '/lookbook' : '/'}`)
  if (menuProbe && menuProbe.ok()) {
    await painted(page)
    const opened = await openDrawerIfPresent(page)
    if (auth === 'signed-out' && opened) fail('Signed-out pages should not open a hamburger drawer.')
    if (auth !== 'signed-out' && !opened) fail(`${auth} hamburger menu did not open.`)
    if (opened) {
      const drawerLinks = await collectVisibleNavLinks(page, '#site-menu a[href]', 'drawer')
      if (auth === 'staff' && drawerLinks.length === 0) fail('Staff hamburger drawer had no NavLink items.')
      for (const hit of drawerLinks) {
        const marked = await page.locator(`#site-menu a[href="${hit.href}"]`).first().getAttribute('data-nav-link')
        if (marked == null) fail(`Drawer link ${hit.href} is missing data-nav-link.`)
      }
    }
  }

  return { routes: routes.length, links, drilldowns }
}

export async function runNavScrollCrawl(browser: Browser, baseURL = VERIFY_BASE_URL): Promise<NavScrollCrawlCounts> {
  const totals: NavScrollCrawlCounts = { routes: 0, links: 0, drilldowns: 0 }
  for (const auth of AUTH_STATES) {
    const storageState =
      auth === 'staff' ? staffStoragePath() : auth === 'client' ? clientStoragePath() : undefined
    const context = await newPhoneContext(browser, { standalone: true, storageState })
    await emulateStandalone(context)
    const page = await context.newPage()
    await page.addInitScript(() => {
      const hideDevOverlay = () => {
        document.querySelectorAll('nextjs-portal').forEach((node) => {
          if (node instanceof HTMLElement) {
            node.style.setProperty('display', 'none', 'important')
            node.style.setProperty('pointer-events', 'none', 'important')
          }
        })
      }
      hideDevOverlay()
      document.addEventListener('DOMContentLoaded', hideDevOverlay)
    })
    try {
      const counts = await crawlAuth(page, auth, baseURL)
      totals.routes += counts.routes
      totals.links += counts.links
      totals.drilldowns += counts.drilldowns
      console.log(
        `nav-scroll ${auth}: ${counts.routes} routes, ${counts.links} nav links, ${counts.drilldowns} drill-downs`,
      )
    } finally {
      await context.close()
    }
  }
  return totals
}
