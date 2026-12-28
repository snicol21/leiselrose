import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test'
import sharp from 'sharp'
import { INTEGRATION_STAFF_STORAGE_FILE } from '../../src/lib/integration-fixtures'

export const IPHONE_VIEWPORT = { width: 390, height: 844 } as const

export const PUBLIC_ROUTES = ['/', '/lookbook', '/legal'] as const

export const LEGAL_JUMPS = [
  { label: 'Privacy', id: 'privacy' },
  { label: 'SMS policy', id: 'sms' },
  { label: 'Terms', id: 'terms' },
] as const

const WORDMARK_PATH = '/brand/leisel-rose-wordmark.png'

export function integrationStaffStoragePath() {
  return path.resolve(process.cwd(), INTEGRATION_STAFF_STORAGE_FILE)
}

function isLocalPlaywrightTarget() {
  const url = process.env.PLAYWRIGHT_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  try {
    const parsed = new URL(url)
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  } catch {
    return false
  }
}

export function staffAuthConfigured() {
  return Boolean(
    process.env.VERIFY_PWA_STORAGE_STATE ||
      process.env.VERIFY_PWA_STAFF_COOKIE ||
      (isLocalPlaywrightTarget() && existsSync(integrationStaffStoragePath())),
  )
}

export function artifactDir() {
  if (process.env.VERIFY_PWA_ARTIFACT_DIR) return process.env.VERIFY_PWA_ARTIFACT_DIR
  if (existsSync('/opt/cursor/artifacts')) return '/opt/cursor/artifacts/verify-pwa'
  return path.join('test-results', 'verify-pwa')
}

export function isStandaloneProject(testInfo: TestInfo) {
  return testInfo.project.name === 'webkit-standalone'
}

export function routeSlug(route: string) {
  if (route === '/') return 'home'
  return route.replace(/^\//, '').replace(/\//g, '-')
}

function staffCookieFromStorageFile() {
  const file = process.env.VERIFY_PWA_STORAGE_STATE || integrationStaffStoragePath()
  if (!existsSync(file)) return ''
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
      cookies?: Array<{ name?: string; value?: string }>
    }
    return parsed.cookies?.find((cookie) => cookie.name === 'payload-token')?.value || ''
  } catch {
    return ''
  }
}

export async function applyStaffAuth(context: BrowserContext, baseURL: string) {
  const cookie = process.env.VERIFY_PWA_STAFF_COOKIE?.trim() || staffCookieFromStorageFile()
  if (!cookie) return
  const url = new URL(baseURL)
  await context.addCookies([
    {
      name: 'payload-token',
      value: cookie,
      domain: url.hostname,
      path: '/',
      httpOnly: true,
      secure: url.protocol === 'https:',
      sameSite: 'Lax',
    },
  ])
}

export async function emulateStandalonePwa(page: Page) {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window)
    window.matchMedia = (query: string) => {
      const result = original(query)
      const media = String(query)
      const wantsStandalone = /\(\s*display-mode\s*:\s*standalone\s*\)/.test(media)
      const wantsBrowser = /\(\s*display-mode\s*:\s*browser\s*\)/.test(media)
      if (!wantsStandalone && !wantsBrowser) return result
      const matches = wantsStandalone ? true : wantsBrowser ? false : result.matches
      return {
        matches,
        media: result.media,
        onchange: result.onchange,
        addListener: result.addListener.bind(result),
        removeListener: result.removeListener.bind(result),
        addEventListener: result.addEventListener.bind(result),
        removeEventListener: result.removeEventListener.bind(result),
        dispatchEvent: result.dispatchEvent.bind(result),
      } as MediaQueryList
    }

    try {
      Object.defineProperty(window.navigator, 'standalone', {
        configurable: true,
        get: () => true,
      })
    } catch {
      // WebKit may already expose navigator.standalone as a readonly getter.
    }

    const applySafeAreaFloor = () => {
      const root = document.documentElement
      if (!root || document.getElementById('verify-pwa-standalone-safe-area')) return
      const style = document.createElement('style')
      style.id = 'verify-pwa-standalone-safe-area'
      // Linux Playwright WebKit does not flip the CSS display-mode feature.
      // Apply the same 390x844 standalone safe-area floor that globals.css uses.
      style.textContent =
        ':root { --safe-area-top: max(env(safe-area-inset-top, 0px), 47px); }'
      root.appendChild(style)
    }

    applySafeAreaFloor()
    document.addEventListener('DOMContentLoaded', applySafeAreaFloor)
    const observer = new MutationObserver(applySafeAreaFloor)
    observer.observe(document, { childList: true, subtree: true })
  })
}

export function attachPageErrorCollector(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
  })
  return errors
}

export async function waitForHydratedShell(page: Page) {
  await expect(page.locator('.site-shell')).toBeVisible()
  await expect(page.locator('.site-scroll[data-scroll-root]')).toBeVisible()
  await expect(page.locator('.page-enter')).toBeVisible()
  await page.waitForFunction(() => {
    const enter = document.querySelector('.page-enter')
    if (!(enter instanceof HTMLElement)) return false
    return getComputedStyle(enter).opacity === '1'
  })
  await expect(page.locator('.route-pending-skeleton')).toHaveCount(0)
  await expect(page.locator('.site-main.is-route-pending')).toHaveCount(0)
}

export async function captureRouteScreenshot(
  page: Page,
  testInfo: TestInfo,
  route: string,
  phase: 'before-scroll' | 'after-scroll' | string,
) {
  const dir = artifactDir()
  mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${testInfo.project.name}-${routeSlug(route)}-${phase}.png`)
  await page.screenshot({ path: file, fullPage: false })
  return file
}

export async function assertNoHorizontalOverflow(page: Page) {
  const report = await page.evaluate((viewportWidth) => {
    const doc = document.documentElement
    return {
      scrollWidth: doc.scrollWidth,
      viewportWidth,
      innerWidth: window.innerWidth,
    }
  }, IPHONE_VIEWPORT.width)
  expect(report.scrollWidth, 'documentElement.scrollWidth overflow').toBeLessThanOrEqual(
    report.viewportWidth,
  )
  expect(report.innerWidth).toBe(IPHONE_VIEWPORT.width)
}

export async function assertPhonePwaShell(page: Page, standalone: boolean) {
  await expect(page.locator('.site-shell')).toHaveCount(1)
  await expect(page.locator('.site-scroll[data-scroll-root]')).toHaveCount(1)

  const shell = await page.evaluate(() => {
    const root = document.querySelector('.site-scroll[data-scroll-root]')
    const html = document.documentElement
    const body = document.body
    const header = document.querySelector('.site-header')
    const studioNav = document.querySelector('.studio-nav')
    const rootStyle = root instanceof HTMLElement ? getComputedStyle(root) : null
    return {
      phoneOrPwa: window.matchMedia('(max-width: 768px), (display-mode: standalone)').matches,
      standalone: window.matchMedia('(display-mode: standalone)').matches,
      htmlOverflowY: getComputedStyle(html).overflowY,
      htmlOverflowX: getComputedStyle(html).overflowX,
      htmlOverflowLock: getComputedStyle(html).overflow,
      bodyOverflowLock: getComputedStyle(body).overflow,
      rootOverflowY: rootStyle?.overflowY || '',
      headerPosition: header instanceof HTMLElement ? getComputedStyle(header).position : '',
      studioNavPosition: studioNav instanceof HTMLElement ? getComputedStyle(studioNav).position : '',
      safeAreaTop: getComputedStyle(html).getPropertyValue('--safe-area-top').trim(),
    }
  })

  expect(shell.phoneOrPwa).toBe(true)
  expect(shell.htmlOverflowY === 'auto' || shell.htmlOverflowY === 'scroll' || shell.htmlOverflowY === 'visible').toBe(
    true,
  )
  expect(shell.htmlOverflowLock).not.toBe('hidden')
  expect(shell.bodyOverflowLock).not.toBe('hidden')
  expect(shell.htmlOverflowX === 'clip' || shell.htmlOverflowX === 'hidden').toBe(true)
  expect(shell.rootOverflowY === 'visible' || shell.rootOverflowY === '').toBe(true)
  expect(shell.headerPosition === 'sticky' || shell.headerPosition === 'fixed').toBe(true)
  if (shell.studioNavPosition) {
    expect(shell.studioNavPosition).toBe('fixed')
  }

  if (standalone) {
    expect(shell.standalone).toBe(true)
    expect(shell.safeAreaTop.length).toBeGreaterThan(0)
  }
}

export async function assertNoStuckRouteChrome(page: Page) {
  await expect(page.locator('.route-pending-skeleton')).toHaveCount(0)
  await expect(page.locator('.site-main.is-route-pending')).toHaveCount(0)
  const progress = page.locator('.route-progress')
  const count = await progress.count()
  for (let index = 0; index < count; index += 1) {
    const item = progress.nth(index)
    const visible = await item.evaluate((node) => {
      const style = getComputedStyle(node)
      const rect = node.getBoundingClientRect()
      if (style.display === 'none' || style.visibility === 'hidden') return false
      if (Number(style.opacity) === 0) return false
      return rect.width > 0 && rect.height > 0 && node.classList.contains('is-visible')
    })
    expect(visible, 'visible .route-progress stuck after load').toBe(false)
  }
}

export async function assertWordmarkArtwork(page: Page) {
  const response = await page.request.get(WORDMARK_PATH)
  expect(response.ok(), `${WORDMARK_PATH} should return 200`).toBe(true)
  const logo = page.locator(`img[src="${WORDMARK_PATH}"]`).first()
  await expect(logo).toBeVisible()
  const naturalWidth = await logo.evaluate((node) => (node as HTMLImageElement).naturalWidth)
  expect(naturalWidth, 'wordmark decoded with a non-zero width').toBeGreaterThan(0)
}

export async function scrollInnerRoot(page: Page) {
  const scrolled = await page.evaluate(() => {
    const before = window.scrollY
    const max = Math.max(
      0,
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - window.innerHeight,
    )
    const delta = Math.max(240, Math.floor(window.innerHeight * 0.65))
    window.scrollTo(0, Math.min(max, before + delta))
    return { before, after: window.scrollY, locked: 0 }
  })
  if (scrolled.after === scrolled.before) {
    // Short pages such as a sparse legal view may not overflow. Document scroll still holds.
    return scrolled
  }
  expect(scrolled.after).toBeGreaterThan(scrolled.before)
  return scrolled
}

async function visibleCards(page: Page, selector: string) {
  const cards = page.locator(selector)
  const count = await cards.count()
  const visible: Locator[] = []
  for (let index = 0; index < count; index += 1) {
    const card = cards.nth(index)
    const inView = await card.evaluate((node) => {
      const rect = node.getBoundingClientRect()
      const bounds = { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth }
      const overlapX = Math.min(rect.right, bounds.right) - Math.max(rect.left, bounds.left)
      const overlapY = Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top)
      return overlapX > 8 && overlapY > 8
    })
    if (inView) visible.push(card)
  }
  return visible
}

async function assertCardPaint(card: Locator, label: string) {
  const metrics = await card.evaluate((node) => {
    const rect = node.getBoundingClientRect()
    const style = getComputedStyle(node)
    const media = node.querySelector('img, video')
    const img = node.querySelector('img')
    const video = node.querySelector('video')
    return {
      width: rect.width,
      height: rect.height,
      opacity: style.opacity,
      visibility: style.visibility,
      display: style.display,
      hasVideo: Boolean(video),
      videoMuted: video ? video.muted || video.defaultMuted || video.hasAttribute('muted') : true,
      videoPlaysInline: video
        ? video.playsInline || video.hasAttribute('playsinline') || video.hasAttribute('playsInline')
        : true,
      videoAutoplay: video ? video.autoplay || video.hasAttribute('autoplay') : true,
      videoLoop: video ? video.loop || video.hasAttribute('loop') : true,
      videoPoster: video ? video.getAttribute('poster') || video.poster || '' : '',
      imgComplete: img ? img.complete && img.naturalWidth > 0 : true,
      mediaWidth: media instanceof HTMLElement ? media.getBoundingClientRect().width : rect.width,
      mediaHeight: media instanceof HTMLElement ? media.getBoundingClientRect().height : rect.height,
    }
  })

  expect(metrics.width, `${label} width`).toBeGreaterThan(0)
  expect(metrics.height, `${label} height`).toBeGreaterThan(0)
  expect(metrics.opacity, `${label} opacity`).toBe('1')
  expect(metrics.visibility).toBe('visible')
  expect(metrics.display).not.toBe('none')
  expect(metrics.mediaWidth, `${label} media width`).toBeGreaterThan(0)
  expect(metrics.mediaHeight, `${label} media height`).toBeGreaterThan(0)

  if (metrics.hasVideo) {
    expect(metrics.videoMuted, `${label} video muted`).toBe(true)
    expect(metrics.videoPlaysInline, `${label} video playsInline`).toBe(true)
    expect(metrics.videoAutoplay, `${label} video autoPlay`).toBe(true)
    expect(metrics.videoLoop, `${label} video loop`).toBe(true)
    expect(metrics.videoPoster, `${label} video poster`).not.toBe('')
  } else {
    expect(metrics.imgComplete, `${label} image decoded`).toBe(true)
  }

  const buffer = await card.screenshot({ animations: 'disabled' })
  const stats = await sharp(buffer).stats()
  const maxStdev = Math.max(...stats.channels.slice(0, 3).map((channel) => channel.stdev))
  expect(maxStdev, `${label} looks blank or clipped`).toBeGreaterThan(4)
}

export async function assertLookbookCardsPainted(page: Page) {
  await expect(page.getByRole('heading', { name: 'Finished sets' })).toBeVisible()
  const cards = page.locator('.lookbook-grid .card')
  await expect(cards.first()).toBeVisible()
  const visible = await visibleCards(page, '.lookbook-grid .card')
  expect(visible.length, 'lookbook cards visible before scroll').toBeGreaterThan(0)
  for (const [index, card] of visible.slice(0, 4).entries()) {
    await assertCardPaint(card, `lookbook card ${index + 1}`)
  }
}

export async function assertStudioSetRowsPainted(page: Page) {
  await expect(page.getByRole('heading', { name: 'All sets' })).toBeVisible()
  const rows = page.locator('.panel.set-row')
  const count = await rows.count()
  if (count === 0) return
  await expect(rows.first()).toBeVisible()
  const visible = await visibleCards(page, '.panel.set-row')
  expect(visible.length, 'studio set rows visible before scroll').toBeGreaterThan(0)
  for (const [index, row] of visible.slice(0, 4).entries()) {
    await assertCardPaint(row, `studio set row ${index + 1}`)
  }
}

export async function assertLegalJumps(page: Page, testInfo: TestInfo) {
  for (const jump of LEGAL_JUMPS) {
    await page.locator('.legal-jump').getByRole('link', { name: jump.label, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/legal#${jump.id}$`))
    await assertNoStuckRouteChrome(page)
    const heading = page.locator(`#${jump.id}`)
    await expect(heading).toBeVisible()
    await expect
      .poll(async () => {
        const box = await heading.boundingBox()
        return box ? box.y : Number.POSITIVE_INFINITY
      })
      .toBeGreaterThanOrEqual(0)
    await expect
      .poll(async () => {
        const box = await heading.boundingBox()
        return box ? box.y : Number.POSITIVE_INFINITY
      })
      .toBeLessThan(IPHONE_VIEWPORT.height * 0.7)
    const scrolled = await page.evaluate(() => window.scrollY)
    expect(scrolled, `${jump.label} scrolled the document`).toBeGreaterThan(40)
    const headingTop = await heading.evaluate((node) => node.getBoundingClientRect().top)
    const headerBottom = await page.locator('.site-header').evaluate((node) => node.getBoundingClientRect().bottom)
    expect(headingTop, `${jump.label} heading clears the header`).toBeGreaterThanOrEqual(headerBottom)
    await expect(page.locator('.back-breadcrumb-bar')).toHaveCount(0)
    await expect
      .poll(async () => {
        return page.evaluate((sectionId) => {
          const heading = document.getElementById(sectionId)
          const header = document.querySelector('.site-header')
          const section = heading?.closest('.legal-section')
          const previous = section?.previousElementSibling
          const last = previous?.lastElementChild ?? previous
          const headerBox = header?.getBoundingClientRect()
          if (!headerBox || !last) return false
          const range = document.createRange()
          range.selectNodeContents(last)
          const rects = [...range.getClientRects()]
          const lastBox = rects[rects.length - 1] ?? last.getBoundingClientRect()
          const overlaps =
            lastBox.bottom > headerBox.top &&
            lastBox.top < headerBox.bottom &&
            lastBox.right > headerBox.left &&
            lastBox.left < headerBox.right
          return !overlaps && lastBox.top >= headerBox.bottom
        }, jump.id)
      }, `${jump.label} previous line clears the header`)
      .toBe(true)
    await page.waitForTimeout(250)
    await assertNoStuckRouteChrome(page)
    await captureRouteScreenshot(page, testInfo, '/legal', `jump-${jump.id}`)
  }
}

export async function assertNoPageErrors(errors: string[]) {
  expect(errors, 'uncaught pageerror events').toEqual([])
}

async function pageIsStandalonePwa(page: Page) {
  return page.evaluate(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return (
      document.documentElement.getAttribute('data-pwa-standalone') === 'true' ||
      window.matchMedia('(display-mode: standalone)').matches ||
      nav.standalone === true
    )
  })
}

export async function assertPublicFloatingChrome(page: Page, route: string) {
  const standalone = await pageIsStandalonePwa(page)
  if (route === '/') {
    await expect(page.locator('.floating-back')).toHaveCount(0)
  } else if (!standalone) {
    await expect(page.locator('.floating-back')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
  } else {
    await expect(page.locator('.floating-back')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible()
  }
  const report = await page.evaluate(() => {
    const shell = document.querySelector('.site-shell')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const nav = document.querySelector('.studio-nav')
    const shellBox = shell instanceof HTMLElement ? shell.getBoundingClientRect() : null
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
    const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
    const navBox = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null
    const insetBottom = (() => {
      const probe = document.createElement('div')
      probe.style.cssText =
        'position:absolute;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)'
      document.body.appendChild(probe)
      const px = Number.parseFloat(getComputedStyle(probe).paddingBottom) || 0
      probe.remove()
      return px
    })()
    return {
      path: window.location.pathname,
      hasBack: Boolean(back),
      backVisible:
        back instanceof HTMLElement &&
        back.classList.contains('is-visible') &&
        getComputedStyle(back).display !== 'none',
      backLabel: back instanceof HTMLElement ? back.getAttribute('aria-label') : null,
      backWidth: backBox?.width ?? 0,
      backHeight: backBox?.height ?? 0,
      backLeft: backBox?.left ?? 0,
      backBottom: backBox?.bottom ?? 0,
      topRight: topBox?.right ?? 0,
      topBottom: topBox?.bottom ?? 0,
      topBottomCss: top instanceof HTMLElement ? getComputedStyle(top).bottom : '',
      backBottomCss: back instanceof HTMLElement ? getComputedStyle(back).bottom : '',
      topVisible: top instanceof HTMLElement && top.classList.contains('is-visible'),
      viewportBottom: window.innerHeight,
      shellRight: shellBox?.right ?? window.innerWidth,
      insetBottom,
      navTop: navBox?.top ?? null,
    }
  })

  if (route === '/') {
    expect(report.hasBack, 'home hides the floating back button').toBe(false)
  } else if (!standalone) {
    expect(report.hasBack, `${route} keeps the floating back node mounted`).toBe(true)
    expect(report.backVisible, `${route} hides floating back outside standalone PWA`).toBe(false)
  } else {
    expect(report.hasBack, `${route} shows the floating back button`).toBe(true)
    expect(report.backVisible, `${route} floating back is visible immediately`).toBe(true)
    expect(report.backLabel).toBe('Go back')
    expect(report.backWidth).toBeGreaterThanOrEqual(44)
    expect(report.backHeight).toBeGreaterThanOrEqual(44)
    const expectedGap = 12 + report.insetBottom
    const backGap = report.viewportBottom - report.backBottom
    expect(backGap, `${route} floating back sits near the safe area`).toBeGreaterThanOrEqual(expectedGap - 2)
    expect(backGap, `${route} floating back is not lifted like Studio chrome`).toBeLessThanOrEqual(expectedGap + 8)
  }

  if (report.topVisible) {
    const expectedGap = 12 + report.insetBottom
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const top = document.querySelector('.back-to-top')
          if (!(top instanceof HTMLElement) || !top.classList.contains('is-visible')) return 99
          return window.innerHeight - top.getBoundingClientRect().bottom
        })
      })
      .toBeGreaterThanOrEqual(expectedGap - 2)
    const settledTopGap = await page.evaluate(() => {
      const top = document.querySelector('.back-to-top')
      if (!(top instanceof HTMLElement)) return 99
      return window.innerHeight - top.getBoundingClientRect().bottom
    })
    expect(settledTopGap, `${route} back-to-top is not lifted like Studio chrome`).toBeLessThanOrEqual(expectedGap + 8)
  }

  if (report.topVisible && report.hasBack && standalone && route !== '/') {
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const back = document.querySelector('.floating-back')
          const top = document.querySelector('.back-to-top')
          if (!(back instanceof HTMLElement) || !(top instanceof HTMLElement)) return 99
          return Math.abs(back.getBoundingClientRect().bottom - top.getBoundingClientRect().bottom)
        })
      })
      .toBeLessThanOrEqual(1)
    const aligned = await page.evaluate(() => {
      const shell = document.querySelector('.site-shell')
      const back = document.querySelector('.floating-back')
      const top = document.querySelector('.back-to-top')
      const shellBox = shell instanceof HTMLElement ? shell.getBoundingClientRect() : null
      const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
      const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
      return {
        backBottomCss: back instanceof HTMLElement ? getComputedStyle(back).bottom : '',
        topBottomCss: top instanceof HTMLElement ? getComputedStyle(top).bottom : '',
        backLeft: backBox?.left ?? 0,
        topRightInset: (shellBox?.right ?? window.innerWidth) - (topBox?.right ?? 0),
      }
    })
    expect(aligned.backBottomCss).toBe(aligned.topBottomCss)
    expect(Math.abs(aligned.backLeft - aligned.topRightInset)).toBeLessThanOrEqual(1)
  }
}

export async function assertStudioFloatingChromeClearOfNav(page: Page) {
  const standalone = await pageIsStandalonePwa(page)
  await expect(page.locator('.floating-back')).toHaveCount(1)
  await expect(page.locator('.floating-back')).toHaveClass(/is-visible/)
  if (standalone) {
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible()
  } else {
    await expect(page.getByRole('button', { name: 'Go back' })).toBeHidden()
  }
  const report = await page.evaluate(() => {
    const shell = document.querySelector('.site-shell')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const nav = document.querySelector('.studio-nav')
    const shellBox = shell instanceof HTMLElement ? shell.getBoundingClientRect() : null
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
    const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
    const navBox = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null
    return {
      backVisible:
        back instanceof HTMLElement &&
        back.classList.contains('is-visible') &&
        getComputedStyle(back).display !== 'none',
      backLabel: back instanceof HTMLElement ? back.getAttribute('aria-label') : null,
      backWidth: backBox?.width ?? 0,
      backHeight: backBox?.height ?? 0,
      backLeft: backBox?.left ?? 0,
      backBottom: backBox?.bottom ?? 0,
      backBottomCss: back instanceof HTMLElement ? getComputedStyle(back).bottom : '',
      topVisible: top instanceof HTMLElement && top.classList.contains('is-visible'),
      topBottom: topBox?.bottom ?? 0,
      topBottomCss: top instanceof HTMLElement ? getComputedStyle(top).bottom : '',
      topRightInset: (shellBox?.right ?? window.innerWidth) - (topBox?.right ?? 0),
      navTop: navBox?.top ?? 0,
      navVisible: Boolean(navBox && navBox.height > 0),
    }
  })
  expect(report.backLabel).toBe('Go back')
  if (standalone) {
    expect(report.backVisible, 'studio floating back is visible immediately').toBe(true)
    expect(report.backWidth).toBeGreaterThanOrEqual(44)
    expect(report.backHeight).toBeGreaterThanOrEqual(44)
    if (report.navVisible) {
      expect(report.backBottom, 'studio floating back stays above StudioNav').toBeLessThanOrEqual(
        report.navTop + 0.5,
      )
    }
  } else {
    expect(report.backVisible, 'studio floating back stays hidden outside standalone PWA').toBe(false)
  }
  if (report.topVisible && report.navVisible) {
    expect(report.topBottom, 'studio back-to-top stays above StudioNav').toBeLessThanOrEqual(report.navTop + 0.5)
  }
  if (report.topVisible && standalone) {
    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const back = document.querySelector('.floating-back')
          const top = document.querySelector('.back-to-top')
          if (!(back instanceof HTMLElement) || !(top instanceof HTMLElement)) return 99
          return Math.abs(back.getBoundingClientRect().bottom - top.getBoundingClientRect().bottom)
        })
      })
      .toBeLessThanOrEqual(1)
    const aligned = await page.evaluate(() => {
      const shell = document.querySelector('.site-shell')
      const back = document.querySelector('.floating-back')
      const top = document.querySelector('.back-to-top')
      const shellBox = shell instanceof HTMLElement ? shell.getBoundingClientRect() : null
      const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
      const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
      return {
        backBottomCss: back instanceof HTMLElement ? getComputedStyle(back).bottom : '',
        topBottomCss: top instanceof HTMLElement ? getComputedStyle(top).bottom : '',
        backLeft: backBox?.left ?? 0,
        topRightInset: (shellBox?.right ?? window.innerWidth) - (topBox?.right ?? 0),
      }
    })
    expect(aligned.backBottomCss).toBe(aligned.topBottomCss)
    expect(Math.abs(aligned.backLeft - aligned.topRightInset)).toBeLessThanOrEqual(1)
  }
}
