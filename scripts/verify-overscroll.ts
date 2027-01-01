import 'dotenv/config'
import { existsSync } from 'node:fs'
import path from 'node:path'
import {
  VERIFY_BASE_URL,
  clientStoragePath,
  fail,
  launchWebkit,
  newPhoneContext,
  screenshotPage,
  verifyArtifactDir,
  waitForAppReady,
  waitForPaintedPage,
} from './verify-lib'

type ChromeReport = {
  headerPadTop: number
  headerTop: number
  backGap: number
  topGap: number
  backVisible: boolean
  topVisible: boolean
  healerDisplay: string
  innerHeight: number
}

async function measureChrome(page: import('@playwright/test').Page): Promise<ChromeReport> {
  return page.evaluate(`(() => {
    const header = document.querySelector('.site-header')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const healer = document.querySelector('.fixed-chrome-heal')
    const headerBox = header instanceof HTMLElement ? header.getBoundingClientRect() : null
    const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
    const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
    return {
      headerPadTop: header instanceof HTMLElement ? Number.parseFloat(getComputedStyle(header).paddingTop) || 0 : -1,
      headerTop: headerBox ? headerBox.top : 999,
      backGap: backBox ? window.innerHeight - backBox.bottom : 999,
      topGap: topBox ? window.innerHeight - topBox.bottom : 999,
      backVisible: back instanceof HTMLElement && back.classList.contains('is-visible'),
      topVisible: top instanceof HTMLElement && top.classList.contains('is-visible') && getComputedStyle(top).opacity === '1',
      healerDisplay: healer instanceof HTMLElement ? getComputedStyle(healer).display : 'missing',
      innerHeight: window.innerHeight,
    }
  })()`)
}

function assertPinned(report: ChromeReport, baselinePad: number, label: string) {
  if (Math.abs(report.headerPadTop - baselinePad) > 0.5) {
    fail(`${label} header top padding ${report.headerPadTop}px drifted from ${baselinePad}px.`)
  }
  if (Math.abs(report.headerTop) > 1) {
    fail(`${label} header top ${report.headerTop.toFixed(1)}px left the viewport top.`)
  }
  if (!report.backVisible) fail(`${label} floating back stayed hidden.`)
  if (report.backGap < 0 || report.backGap > 40) {
    fail(`${label} floating back bottom gap ${report.backGap.toFixed(1)}px was outside 0 to 40px.`)
  }
  if (report.topVisible && (report.topGap < 0 || report.topGap > 40)) {
    fail(`${label} back-to-top bottom gap ${report.topGap.toFixed(1)}px was outside 0 to 40px.`)
  }
  if (report.healerDisplay !== 'none') {
    fail(`${label} viewport healer display was ${report.healerDisplay}.`)
  }
}

async function installHealProbe(page: import('@playwright/test').Page) {
  await page.evaluate(`(() => {
    window.__lrOverscrollHeal = { healerShown: 0, restoreScrolls: 0 }
    const healer = document.querySelector('.fixed-chrome-heal')
    if (healer instanceof HTMLElement) {
      Object.defineProperty(healer.style, 'display', {
        configurable: true,
        get() { return this.getPropertyValue('display') },
        set(value) {
          if (String(value) === 'block') window.__lrOverscrollHeal.healerShown += 1
          this.setProperty('display', String(value))
        },
      })
    }
    const original = window.scrollTo.bind(window)
    window.scrollTo = (...args) => {
      const first = args[0]
      if (first && typeof first === 'object' && first.behavior === 'instant') {
        window.__lrOverscrollHeal.restoreScrolls += 1
      }
      return original(...args)
    }
  })()`)
}

async function dispatchRubberBand(page: import('@playwright/test').Page) {
  await page.evaluate(`(async () => {
    const vv = window.visualViewport
    const patch = (offsetTop, height) => {
      if (vv) {
        Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => offsetTop })
        Object.defineProperty(vv, 'height', { configurable: true, get: () => height })
      }
      Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => height })
    }
    patch(-48, 780)
    vv?.dispatchEvent(new Event('resize'))
    vv?.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    patch(36, 800)
    vv?.dispatchEvent(new Event('scroll'))
    vv?.dispatchEvent(new Event('resize'))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    patch(0, 844)
    vv?.dispatchEvent(new Event('resize'))
    vv?.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
    await new Promise((resolve) => setTimeout(resolve, 80))
  })()`)
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const storage = clientStoragePath()
  if (!existsSync(storage)) fail('Client storage state is missing. Run pnpm verify:login.')

  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, {
    standalone: true,
    storageState: storage,
  })
  const page = await context.newPage()
  const artifacts = verifyArtifactDir()
  try {
    await page.goto(`${VERIFY_BASE_URL}/my-nails`, { waitUntil: 'load' })
    await waitForPaintedPage(page)
    await page.addStyleTag({
      content: ':root { --safe-area-top: max(env(safe-area-inset-top, 0px), 47px); }',
    })
    await page.locator('.site-header').waitFor({ timeout: 10_000 })
    await page.locator('.floating-back').waitFor({ timeout: 10_000 })
    await page.locator('.back-to-top').waitFor({ timeout: 10_000 })
    await installHealProbe(page)

    const baseline = await measureChrome(page)
    if (baseline.headerPadTop < 40) {
      fail(`My nails header top padding started at ${baseline.headerPadTop}px, expected the standalone safe area.`)
    }
    assertPinned(baseline, baseline.headerPadTop, 'initial my nails')

    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
    await page.waitForTimeout(150)
    await page.locator('.back-to-top.is-visible').waitFor({ timeout: 10_000 })
    await page.waitForFunction(() => {
      const btn = document.querySelector('.back-to-top')
      if (!(btn instanceof HTMLElement) || !btn.classList.contains('is-visible')) return false
      return getComputedStyle(btn).opacity === '1'
    })
    assertPinned(await measureChrome(page), baseline.headerPadTop, 'after scrolling down')

    await page.evaluate('window.scrollTo(0, 0)')
    await page.waitForTimeout(150)
    await dispatchRubberBand(page)
    assertPinned(await measureChrome(page), baseline.headerPadTop, 'after top rubber-band events')

    await page.evaluate('window.scrollTo(0, Math.min(520, document.documentElement.scrollHeight))')
    await page.waitForTimeout(200)
    await page.locator('.back-to-top.is-visible').waitFor({ timeout: 10_000 })
    await page.waitForFunction(() => {
      const btn = document.querySelector('.back-to-top')
      if (!(btn instanceof HTMLElement) || !btn.classList.contains('is-visible')) return false
      return getComputedStyle(btn).opacity === '1'
    })
    const after = await measureChrome(page)
    assertPinned(after, baseline.headerPadTop, 'after scrolling down again')

    const probe = (await page.evaluate(`window.__lrOverscrollHeal`)) as {
      healerShown?: number
      restoreScrolls?: number
    } | null
    if (!probe || (probe.healerShown ?? 0) > 0) {
      fail(`Rubber-band overscroll showed the viewport healer ${probe?.healerShown ?? 'unknown'} times.`)
    }
    if ((probe.restoreScrolls ?? 0) > 0) {
      fail(`Rubber-band overscroll restored window scroll ${probe.restoreScrolls} times.`)
    }

    await screenshotPage(page, path.join(artifacts, 'overscroll-after.png'))
    console.log(
      `my nails pad=${after.headerPadTop} backGap=${after.backGap.toFixed(1)} topGap=${after.topGap.toFixed(1)}`,
    )
  } finally {
    await context.close()
    await browser.close()
  }

  const elapsedMs = Date.now() - started
  const seconds = (elapsedMs / 1000).toFixed(1)
  if (elapsedMs > 120_000) fail(`verify:overscroll exceeded 120s at ${seconds}s.`)
  console.log(`verify:overscroll ok in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
