import 'dotenv/config'
import { existsSync } from 'node:fs'
import {
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
  scrollActiveTo,
  staffStoragePath,
  waitForAppReady,
  waitForPaintedPage,
} from './verify-lib'

type PinReport = {
  innerHeight: number
  safeBottom: number
  btnBottom: number
  btnGap: number
  footerGap: number
  btnVisible: boolean
  overlapsFooterLink: boolean
  containingBlock: string | null
  navTop: number | null
}

async function measurePin(page: import('@playwright/test').Page): Promise<PinReport> {
  return page.evaluate(() => {
    const btn = document.querySelector('.back-to-top')
    const footer = document.querySelector('.site-footer')
    const nav = document.querySelector('.studio-nav')
    const probe = document.createElement('div')
    probe.style.cssText =
      'position:absolute;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)'
    document.body.appendChild(probe)
    const safeBottom = Number.parseFloat(getComputedStyle(probe).paddingBottom) || 0
    probe.remove()

    let containingBlock: string | null = null
    let node: HTMLElement | null = btn instanceof HTMLElement ? btn.parentElement : null
    while (node) {
      const style = getComputedStyle(node)
      if (
        style.transform !== 'none' ||
        style.filter !== 'none' ||
        style.perspective !== 'none' ||
        (style.contain && style.contain !== 'none') ||
        (style.willChange && style.willChange !== 'auto')
      ) {
        containingBlock = `${node.tagName.toLowerCase()}${node.className ? `.${String(node.className).trim().replace(/\s+/g, '.')}` : ''}`
        break
      }
      node = node.parentElement
    }

    const btnBox = btn instanceof HTMLElement ? btn.getBoundingClientRect() : null
    const footerBox = footer instanceof HTMLElement ? footer.getBoundingClientRect() : null
    const links = Array.from(document.querySelectorAll('.site-footer a'))
    const overlapsFooterLink = Boolean(
      btnBox &&
        links.some((link) => {
          const box = link.getBoundingClientRect()
          return !(
            btnBox.right <= box.left ||
            btnBox.left >= box.right ||
            btnBox.bottom <= box.top ||
            btnBox.top >= box.bottom
          )
        }),
    )

    return {
      innerHeight: window.innerHeight,
      safeBottom,
      btnBottom: btnBox?.bottom ?? 0,
      btnGap: btnBox ? window.innerHeight - btnBox.bottom : 999,
      footerGap: footerBox ? window.innerHeight - footerBox.bottom : 999,
      btnVisible:
        btn instanceof HTMLElement &&
        btn.classList.contains('is-visible') &&
        getComputedStyle(btn).opacity === '1',
      overlapsFooterLink,
      containingBlock,
      navTop: nav instanceof HTMLElement ? nav.getBoundingClientRect().top : null,
    }
  })
}

async function assertFixedChromeAncestors(
  page: import('@playwright/test').Page,
  label: string,
) {
  const report = await page.evaluate(() => {
    const selectors = ['.studio-nav', '.floating-back', '.back-to-top']
    const problems: string[] = []
    for (const selector of selectors) {
      const node = document.querySelector(selector)
      if (!(node instanceof HTMLElement)) continue
      if (selector === '.studio-nav') {
        if (!node.closest('.site-shell') && node.parentElement !== document.body) {
          problems.push(`${selector} parent is ${node.parentElement?.tagName || 'none'}, expected the Studio shell`)
        }
      } else if (node.parentElement !== document.body) {
        problems.push(`${selector} parent is ${node.parentElement?.tagName || 'none'}, expected BODY`)
      }
      let current: HTMLElement | null = node.parentElement
      while (current) {
        const style = getComputedStyle(current)
        const bad =
          (style.transform && style.transform !== 'none') ||
          (style.filter && style.filter !== 'none') ||
          (style.perspective && style.perspective !== 'none') ||
          (style.willChange && style.willChange !== 'auto') ||
          (style.contain && style.contain !== 'none')
        if (bad) {
          problems.push(
            `${selector} ancestor ${current.tagName.toLowerCase()}${current.className ? `.${String(current.className).trim().replace(/\s+/g, '.')}` : ''} has transform=${style.transform} filter=${style.filter} perspective=${style.perspective} will-change=${style.willChange} contain=${style.contain}`,
          )
          break
        }
        current = current.parentElement
      }
    }
    return problems
  })
  if (report.length) fail(`${label} fixed chrome is pinned under a containing ancestor: ${report[0]}`)
}

async function assertPinned(
  page: import('@playwright/test').Page,
  label: string,
  opts: { studio?: boolean } = {},
) {
  await scrollActiveTo(page, 'bottom')
  await assertFixedChromeAncestors(page, label)
  await page.locator('.back-to-top.is-visible').waitFor({ timeout: 10_000 })
  await page.waitForFunction(() => {
    const btn = document.querySelector('.back-to-top')
    if (!(btn instanceof HTMLElement) || !btn.classList.contains('is-visible')) return false
    if (btn.getAnimations().some((animation) => animation.playState === 'running')) return false
    return getComputedStyle(btn).opacity === '1'
  })
  const atBottom = await measurePin(page)
  if (!atBottom.btnVisible) fail(`${label} back-to-top stayed hidden at the bottom.`)
  if (atBottom.containingBlock) {
    fail(`${label} back-to-top containing block ${atBottom.containingBlock} can unpin the button.`)
  }
  if (atBottom.overlapsFooterLink) fail(`${label} back-to-top overlaps a footer link.`)
  if (!opts.studio && Math.abs(atBottom.footerGap) > 8) {
    fail(`${label} footer gap ${atBottom.footerGap.toFixed(1)}px left blank space below the footer.`)
  }
  if (opts.studio) {
    if (atBottom.navTop == null) fail(`${label} studio tabs were missing.`)
    const footer = await page.evaluate(() => {
      const node = document.querySelector('.site-footer')
      return node instanceof HTMLElement ? node.getBoundingClientRect().bottom : 0
    })
    if (Math.abs(footer - (atBottom.navTop ?? 0)) > 8) {
      fail(`${label} studio footer bottom ${footer.toFixed(1)}px left the tab bar top ${(atBottom.navTop ?? 0).toFixed(1)}px.`)
    }
    if (atBottom.btnBottom > (atBottom.navTop ?? 0) + 0.5) {
      fail(`${label} back-to-top overlapped the studio tabs.`)
    }
    const studioGap = atBottom.innerHeight - atBottom.btnBottom
    if (studioGap < 48) fail(`${label} studio back-to-top sat too close to the viewport bottom.`)
  } else {
    const maxGap = 24 + atBottom.safeBottom
    if (atBottom.btnGap < 0 || atBottom.btnGap > maxGap) {
      fail(`${label} back-to-top gap ${atBottom.btnGap.toFixed(1)}px was outside 0 to ${maxGap}.`)
    }
  }

  await page.evaluate(() => {
    const studio = document.documentElement.classList.contains('studio-app-shell')
    const root = document.querySelector('[data-scroll-root]')
    if (studio && root instanceof HTMLElement) {
      root.scrollBy(0, -Math.min(360, root.scrollTop))
      return
    }
    window.scrollBy(0, -Math.min(360, window.scrollY))
  })
  await page.waitForTimeout(150)
  const mid = await measurePin(page)
  if (opts.studio) {
    if (mid.navTop != null && mid.btnBottom > mid.navTop + 0.5) {
      fail(`${label} back-to-top left the studio tab clearance after scrolling up.`)
    }
  } else {
    const maxGap = 24 + mid.safeBottom
    if (mid.btnGap < 0 || mid.btnGap > maxGap) {
      fail(`${label} back-to-top drifted to ${mid.btnGap.toFixed(1)}px after scrolling up.`)
    }
  }
  console.log(
    `${label} bottomGap=${atBottom.btnGap.toFixed(1)} footerGap=${atBottom.footerGap.toFixed(1)} midGap=${mid.btnGap.toFixed(1)}`,
  )
}

async function waitForBackToTopReady(page: import('@playwright/test').Page) {
  await page.waitForFunction(() => {
    const btn = document.querySelector('.back-to-top')
    if (!(btn instanceof HTMLElement) || !btn.classList.contains('is-visible')) return false
    if (btn.getAnimations().some((animation) => animation.playState === 'running')) return false
    return getComputedStyle(btn).opacity === '1'
  }, undefined, { timeout: 10_000 })
}

async function assertSetChromePinned(page: import('@playwright/test').Page, label: string) {
  await waitForBackToTopReady(page)
  const report = await page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const headerBox = header instanceof HTMLElement ? header.getBoundingClientRect() : null
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
    const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
    return {
      headerTop: headerBox ? headerBox.top : 999,
      headerBottom: headerBox ? headerBox.bottom : -1,
      backGap: backBox ? window.innerHeight - backBox.bottom : 999,
      topGap: topBox ? window.innerHeight - topBox.bottom : 999,
      backVisible: back instanceof HTMLElement && back.classList.contains('is-visible') && getComputedStyle(back).display !== 'none',
    }
  })
  if (Math.abs(report.headerTop) > 1) fail(`${label} header top ${report.headerTop.toFixed(1)}px left the viewport top.`)
  if (report.headerBottom <= 0) fail(`${label} header left the viewport.`)
  if (!report.backVisible) fail(`${label} floating back stayed hidden.`)
  if (report.backGap < 0 || report.backGap > 24) {
    fail(`${label} floating back bottom gap ${report.backGap.toFixed(1)}px was outside 0 to 24px.`)
  }
  if (report.topGap < 0 || report.topGap > 24) {
    fail(`${label} back-to-top bottom gap ${report.topGap.toFixed(1)}px was outside 0 to 24px.`)
  }
}

async function scrollFirstLookbookCardToMid(page: import('@playwright/test').Page) {
  await page.locator('.lookbook-grid .card').first().waitFor({ timeout: 10_000 })
  await page.evaluate(() => {
    const card = document.querySelector('.lookbook-grid .card')
    if (!(card instanceof HTMLElement)) return
    const box = card.getBoundingClientRect()
    const target = window.scrollY + box.top + box.height / 2 - window.innerHeight / 2
    window.scrollTo(0, Math.max(0, Math.round(target)))
  })
  await page.waitForTimeout(250)
}

async function playFirstLookbookVideo(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    const video = document.querySelector('.lookbook-grid .card video')
    if (!(video instanceof HTMLVideoElement)) return
    video.muted = true
    void video.play().catch(() => undefined)
  })
  await page.waitForTimeout(400)
}

async function simulateToolbarCollapse(page: import('@playwright/test').Page) {
  await page.evaluate(`(async () => {
    const vv = window.visualViewport
    const patch = (offsetTop, height) => {
      if (vv) {
        Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => offsetTop })
        Object.defineProperty(vv, 'height', { configurable: true, get: () => height })
      }
    }
    patch(0, 760)
    vv?.dispatchEvent(new Event('resize'))
    vv?.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    patch(36, 800)
    vv?.dispatchEvent(new Event('scroll'))
    vv?.dispatchEvent(new Event('resize'))
    await new Promise((resolve) => setTimeout(resolve, 80))
    patch(0, window.innerHeight)
    vv?.dispatchEvent(new Event('resize'))
    vv?.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
  })()`)
  await page.waitForTimeout(120)
}

async function assertLookbookGridChrome(
  page: import('@playwright/test').Page,
  label: string,
  standalone: boolean,
) {
  const report = await page.evaluate(() => {
    const header = document.querySelector('.site-header')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const card = document.querySelector('.lookbook-grid .card')
    const headerBox = header instanceof HTMLElement ? header.getBoundingClientRect() : null
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
    const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
    const cardBox = card instanceof HTMLElement ? card.getBoundingClientRect() : null
    const topVisible =
      top instanceof HTMLElement &&
      top.classList.contains('is-visible') &&
      getComputedStyle(top).opacity === '1'
    return {
      headerTop: headerBox ? headerBox.top : 999,
      headerBottom: headerBox ? headerBox.bottom : -1,
      backGap: backBox ? window.innerHeight - backBox.bottom : 999,
      topGap: topBox ? window.innerHeight - topBox.bottom : 999,
      backVisible:
        back instanceof HTMLElement &&
        back.classList.contains('is-visible') &&
        getComputedStyle(back).display !== 'none',
      topVisible,
      cardOnScreen: Boolean(cardBox && cardBox.bottom > 0 && cardBox.top < window.innerHeight),
      scrollY: window.scrollY,
    }
  })
  if (Math.abs(report.headerTop) > 1) fail(`${label} header top ${report.headerTop.toFixed(1)}px left the viewport top.`)
  if (report.headerBottom <= 0) fail(`${label} header left the viewport.`)
  if (!report.cardOnScreen) fail(`${label} first lookbook card left the viewport.`)
  if (standalone) {
    if (!report.backVisible) fail(`${label} floating back stayed hidden.`)
    if (report.backGap < 0 || report.backGap > 24) {
      fail(`${label} floating back bottom gap ${report.backGap.toFixed(1)}px was outside 0 to 24px.`)
    }
  }
  if (report.scrollY > 400) {
    await waitForBackToTopReady(page)
    const topGap = await page.evaluate(() => {
      const top = document.querySelector('.back-to-top')
      return top instanceof HTMLElement ? window.innerHeight - top.getBoundingClientRect().bottom : 999
    })
    if (topGap < 0 || topGap > 24) {
      fail(`${label} back-to-top bottom gap ${topGap.toFixed(1)}px was outside 0 to 24px.`)
    }
  } else if (report.topVisible && (report.topGap < 0 || report.topGap > 24)) {
    fail(`${label} back-to-top bottom gap ${report.topGap.toFixed(1)}px was outside 0 to 24px.`)
  }
}

async function checkLookbookGrid(
  browser: import('@playwright/test').Browser,
  standalone: boolean,
) {
  const context = await newPhoneContext(browser, { standalone })
  const page = await context.newPage()
  const mode = standalone ? 'standalone' : 'browser'
  try {
    await openRoute(page, '/lookbook')
    await scrollFirstLookbookCardToMid(page)
    await playFirstLookbookVideo(page)
    await assertLookbookGridChrome(page, `public lookbook ${mode} mid card`, standalone)
    await simulateToolbarCollapse(page)
    await assertLookbookGridChrome(page, `public lookbook ${mode} after toolbar events`, standalone)
    if ((await page.evaluate(() => window.scrollY)) <= 400) {
      await page.evaluate('window.scrollTo(0, 420)')
      await page.waitForTimeout(250)
      await playFirstLookbookVideo(page)
      await assertLookbookGridChrome(page, `public lookbook ${mode} past back-to-top`, standalone)
    }
  } finally {
    await context.close()
  }
}

async function openRoute(page: import('@playwright/test').Page, route: string) {
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
  await waitForPaintedPage(page)
}

async function assertStandaloneMediaPath(page: import('@playwright/test').Page, label: string) {
  const boot = await page.evaluate(() => ({
    standalone: (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
    attr: document.documentElement.getAttribute('data-pwa-standalone'),
    overlayOpen: document.documentElement.classList.contains('is-overlay-open'),
  }))
  if (!boot.standalone) fail(`${label} navigator.standalone was not true.`)
  if (boot.attr !== 'true') fail(`${label} data-pwa-standalone was ${boot.attr ?? 'missing'}.`)
  if (boot.overlayOpen) fail(`${label} html.is-overlay-open stayed on after launch.`)

  const report = await page.evaluate(() => {
    const sheets = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    const critical = document.getElementById('lr-critical-launch')
    const head = Array.from(document.head.querySelectorAll('style#lr-critical-launch, link[rel="stylesheet"]'))
    const criticalIndex = head.findIndex((node) => node.id === 'lr-critical-launch')
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList
      try {
        rules = sheet.cssRules
      } catch {
        continue
      }
      for (const rule of Array.from(rules)) {
        if (!(rule instanceof CSSMediaRule)) continue
        if (!/display-mode:\s*standalone/.test(rule.conditionText)) continue
        if (/\band\b/.test(rule.conditionText)) continue
        try {
          rule.media.mediaText = 'all'
        } catch {
          void 0
        }
      }
    }
    document.documentElement.removeAttribute('data-pwa-standalone')
    const button = document.querySelector('.floating-back')
    const display = button instanceof HTMLElement ? getComputedStyle(button).display : 'missing'
    return {
      display,
      printSheets: sheets.filter((link) => link instanceof HTMLLinkElement && link.media === 'print').length,
      criticalAfterStylesheets: criticalIndex === head.length - 1 && Boolean(critical),
    }
  })
  if (report.printSheets > 0) fail(`${label} stylesheets stayed media=print after paint.`)
  if (report.display === 'none' || report.display === 'missing') {
    fail(
      `${label} standalone CSS media path left floating back display ${report.display}` +
        `${report.criticalAfterStylesheets ? ' with critical launch CSS after globals' : ''}.`,
    )
  }
}

async function assertFloatingBackVisible(page: import('@playwright/test').Page, label: string) {
  await page.locator('.floating-back').waitFor({ timeout: 10_000 })
  await page.waitForFunction(() => {
    const button = document.querySelector('.floating-back')
    if (!(button instanceof HTMLElement) || !button.classList.contains('is-visible')) return false
    if (button.getAnimations().some((animation) => animation.playState === 'running')) return false
    return getComputedStyle(button).opacity === '1'
  })
  const report = await page.evaluate(() => {
    const button = document.querySelector('.floating-back')
    if (!(button instanceof HTMLElement)) return null
    const style = getComputedStyle(button)
    const box = button.getBoundingClientRect()
    return {
      display: style.display,
      opacity: style.opacity,
      visibleClass: button.classList.contains('is-visible'),
      inViewport:
        box.width > 0 &&
        box.height > 0 &&
        box.bottom > 0 &&
        box.top < window.innerHeight &&
        box.right > 0 &&
        box.left < window.innerWidth,
    }
  })
  if (!report) fail(`${label} floating back was missing.`)
  if (report.display === 'none') fail(`${label} floating back stayed display none.`)
  if (report.opacity !== '1') fail(`${label} floating back opacity was ${report.opacity}.`)
  if (!report.visibleClass) fail(`${label} floating back lacked is-visible.`)
  if (!report.inViewport) fail(`${label} floating back was outside the viewport.`)
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const browser = await launchWebkit()
  await checkLookbookGrid(browser, false)
  await checkLookbookGrid(browser, true)
  const publicContext = await newPhoneContext(browser, { standalone: true })
  const publicPage = await publicContext.newPage()
  try {
    await openRoute(publicPage, '/')
    await openRoute(publicPage, '/lookbook')
    await assertFixedChromeAncestors(publicPage, 'public lookbook top')
    await publicPage.evaluate(() => window.scrollTo(0, Math.round(document.documentElement.scrollHeight / 2)))
    await publicPage.waitForTimeout(150)
    await assertFixedChromeAncestors(publicPage, 'public lookbook mid')
    await assertFloatingBackVisible(publicPage, 'public lookbook')
    await assertStandaloneMediaPath(publicPage, 'public lookbook')
    await openRoute(publicPage, '/lookbook')
    await assertPinned(publicPage, 'public lookbook')
    const lookbookSet = publicPage.locator('a.card-link[href^="/lookbook/"]').first()
    await lookbookSet.click()
    await publicPage.waitForURL('**/lookbook/*')
    await waitForPaintedPage(publicPage)
    await assertFloatingBackVisible(publicPage, 'public lookbook set')
    let pinnedScroll = false
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await publicPage.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
      await publicPage.waitForTimeout(450)
      if ((await publicPage.evaluate(() => window.scrollY)) > 400) {
        pinnedScroll = true
        break
      }
    }
    if (!pinnedScroll) fail('public lookbook set did not stay scrolled past the back-to-top threshold.')
    await assertSetChromePinned(publicPage, 'public lookbook set bottom')
    await publicPage.evaluate('window.scrollTo(0, Math.max(420, Math.round(document.documentElement.scrollHeight * 0.45)))')
    await publicPage.waitForTimeout(200)
    await assertFixedChromeAncestors(publicPage, 'public lookbook set mid')
    await assertSetChromePinned(publicPage, 'public lookbook set mid scroll')
    await publicPage.evaluate(`(async () => {
      const vv = window.visualViewport
      const patch = (offsetTop, height) => {
        if (vv) {
          Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => offsetTop })
          Object.defineProperty(vv, 'height', { configurable: true, get: () => height })
        }
      }
      patch(0, 760)
      vv?.dispatchEvent(new Event('resize'))
      vv?.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      patch(36, 800)
      vv?.dispatchEvent(new Event('scroll'))
      vv?.dispatchEvent(new Event('resize'))
      await new Promise((resolve) => setTimeout(resolve, 80))
      patch(0, window.innerHeight)
      vv?.dispatchEvent(new Event('resize'))
      vv?.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('resize'))
    })()`)
    await publicPage.waitForTimeout(120)
    await assertSetChromePinned(publicPage, 'public lookbook set after toolbar events')
    await openRoute(publicPage, '/login')
    await assertFloatingBackVisible(publicPage, 'public login')
    await assertPinned(publicPage, 'public login')
  } finally {
    await publicContext.close()
  }

  const storage = staffStoragePath()
  if (!existsSync(storage)) fail('Staff storage state is missing. Run pnpm verify:login.')
  const staffContext = await newPhoneContext(browser, {
    standalone: true,
    storageState: storage,
  })
  const staffPage = await staffContext.newPage()
  try {
    for (const route of ['/studio/earnings', '/studio/appointments', '/studio', '/studio/sets'] as const) {
      await openRoute(staffPage, route)
      await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
      await assertFixedChromeAncestors(staffPage, `${route} top`)
      await scrollActiveTo(staffPage, 'middle')
      await staffPage.waitForTimeout(150)
      await assertFixedChromeAncestors(staffPage, `${route} mid`)
    }
    await openRoute(staffPage, '/studio/sets')
    await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await assertFloatingBackVisible(staffPage, 'studio sets')
    await assertPinned(staffPage, 'studio sets', { studio: true })
    const studioSet = staffPage.locator('a[href^="/studio/sets/"]:not([href="/studio/sets/new"])').first()
    await studioSet.click()
    await staffPage.waitForURL('**/studio/sets/*')
    await waitForPaintedPage(staffPage)
    await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await assertFixedChromeAncestors(staffPage, 'studio set top')
    await scrollActiveTo(staffPage, 'middle')
    await staffPage.waitForTimeout(150)
    await assertFixedChromeAncestors(staffPage, 'studio set mid')
    await assertFloatingBackVisible(staffPage, 'studio set')
    await openRoute(staffPage, '/studio')
    await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await assertFloatingBackVisible(staffPage, 'studio home')
    await assertPinned(staffPage, 'studio home', { studio: true })
  } finally {
    await staffContext.close()
    await browser.close()
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  if (Date.now() - started > 120_000) fail(`verify:fab took ${seconds}s.`)
  console.log(`verify:fab finished in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
