import 'dotenv/config'
import path from 'node:path'
import type { Page } from '@playwright/test'
import {
  VERIFY_BASE_URL,
  ensureDir,
  fail,
  launchWebkit,
  meanAbsDiff,
  newPhoneContext,
  sampleRgb,
  screenshotPage,
  verifyArtifactDir,
  waitForAppReady,
  writeFrameStrip,
} from './verify-lib'

const FRAME_MS = [0, 400, 1200, 1580, 2500, 2900] as const
const SPLASH = path.resolve(process.cwd(), 'public/splash/apple-splash-1170x2532.png')

type LaunchPaint = {
  firstPaintMs: number | null
  overlay: { top: number; right: number; bottom: number; left: number; width: number; height: number }
  rose: { x: number; y: number }
  viewport: { width: number; height: number }
  shellVisibility: string
  launchState: string | null
}

async function readLaunchPaint(page: Page): Promise<LaunchPaint> {
  return page.evaluate(() => {
    const overlay = document.querySelector('.app-launch-loader-boot')
    const rose = document.querySelector('.launch-bloom')
    const shell = document.querySelector('.site-shell')
    if (!(overlay instanceof HTMLElement) || !(rose instanceof HTMLElement) || !(shell instanceof HTMLElement)) {
      throw new Error('Launch overlay, rose, or shell was missing.')
    }
    const overlayBox = overlay.getBoundingClientRect()
    const roseBox = rose.getBoundingClientRect()
    const paints = performance.getEntriesByType('paint')
    const firstPaint =
      paints.find((entry) => entry.name === 'first-paint') ||
      paints.find((entry) => entry.name === 'first-contentful-paint')
    return {
      firstPaintMs: firstPaint ? firstPaint.startTime : null,
      overlay: {
        top: overlayBox.top,
        right: overlayBox.right,
        bottom: overlayBox.bottom,
        left: overlayBox.left,
        width: overlayBox.width,
        height: overlayBox.height,
      },
      rose: {
        x: roseBox.left + roseBox.width / 2,
        y: roseBox.top + roseBox.height / 2,
      },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      shellVisibility: getComputedStyle(shell).visibility,
      launchState: document.documentElement.getAttribute('data-app-launch'),
    }
  })
}

async function measureFirstPaint(baseURL: string) {
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, { standalone: true })
  const page = await context.newPage()
  try {
    await page.goto(`${baseURL}/`, { waitUntil: 'commit' })
    await page.locator('.app-launch-loader-boot').waitFor({ state: 'visible', timeout: 10_000 })
    await page.waitForFunction(
      () =>
        performance
          .getEntriesByType('paint')
          .some((entry) => entry.name === 'first-paint' || entry.name === 'first-contentful-paint'),
      { timeout: 10_000 },
    )
    const paint = await page.evaluate(() => {
      const paints = performance.getEntriesByType('paint')
      const firstPaint = paints.find((entry) => entry.name === 'first-paint')
      const firstContent = paints.find((entry) => entry.name === 'first-contentful-paint')
      return {
        firstPaintMs: firstPaint ? firstPaint.startTime : firstContent ? firstContent.startTime : null,
        firstContentfulPaintMs: firstContent ? firstContent.startTime : null,
      }
    })
    return paint
  } finally {
    await context.close()
    await browser.close()
  }
}

async function assertLaunchChromeHiddenWithoutCss(baseURL: string) {
  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, { standalone: true })
  await context.route(/\.css(\?|$)/, (route) => route.abort())
  const page = await context.newPage()
  try {
    await page.goto(`${baseURL}/`, { waitUntil: 'commit' })
    await page.locator('.app-launch-loader-boot').waitFor({ state: 'visible', timeout: 10_000 })
    const leaks = await page.evaluate(() => {
      const visibleText: string[] = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent?.replace(/\s+/g, ' ').trim()
        if (!text) continue
        const el = walker.currentNode.parentElement
        if (!el) continue
        const style = getComputedStyle(el)
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue
        const box = el.getBoundingClientRect()
        const clipped =
          style.clip === 'rect(0px, 0px, 0px, 0px)' ||
          style.clipPath === 'inset(50%)' ||
          (box.width <= 1 && box.height <= 1)
        if (clipped) continue
        if (box.width <= 0 || box.height <= 0) continue
        visibleText.push(text)
      }
      const skip = document.querySelector('.skip-link')
      const skipStyle = skip instanceof HTMLElement ? getComputedStyle(skip) : null
      const skipBox = skip instanceof HTMLElement ? skip.getBoundingClientRect() : null
      return {
        visibleText,
        skipVisible: Boolean(
          skipStyle &&
            skipBox &&
            skipStyle.display !== 'none' &&
            skipStyle.visibility !== 'hidden' &&
            Number(skipStyle.opacity) !== 0 &&
            skipBox.width > 1 &&
            skipBox.height > 1 &&
            skipStyle.clip !== 'rect(0px, 0px, 0px, 0px)' &&
            skipStyle.clipPath !== 'inset(50%)',
        ),
        label: document.querySelector('.launch-bloom .sr-only')?.textContent ?? '',
      }
    })
    if (leaks.label !== 'Opening Leisel Rose') {
      fail('Launch bloom lost its screen reader label.')
    }
    if (leaks.skipVisible) {
      fail('Skip to content was visible while launch stylesheets were blocked.')
    }
    if (leaks.visibleText.length) {
      fail(`Visible text leaked over the launch overlay: ${leaks.visibleText.join(' | ')}`)
    }
  } finally {
    await context.close()
    await browser.close()
  }
}

async function main() {
  await waitForAppReady()
  const dir = ensureDir(path.join(verifyArtifactDir(), 'launch'))
  const beforeHost = process.env.LAUNCH_PAINT_BEFORE_URL
  if (beforeHost) {
    const before = await measureFirstPaint(beforeHost)
    console.log(
      `first paint before host=${beforeHost} fp=${before.firstPaintMs ?? 'none'} fcp=${before.firstContentfulPaintMs ?? 'none'}`,
    )
  }
  const after = await measureFirstPaint(VERIFY_BASE_URL)
  console.log(
    `first paint after host=${VERIFY_BASE_URL} fp=${after.firstPaintMs ?? 'none'} fcp=${after.firstContentfulPaintMs ?? 'none'}`,
  )
  await assertLaunchChromeHiddenWithoutCss(VERIFY_BASE_URL)

  const browser = await launchWebkit()
  const context = await newPhoneContext(browser, { standalone: true })
  const page = await context.newPage()
  const frames: string[] = []
  try {
    await page.goto(`${VERIFY_BASE_URL}/`, { waitUntil: 'commit' })
    await page.locator('.app-launch-loader-boot').waitFor({ state: 'visible', timeout: 10_000 })
    await page.evaluate(() => {
      const root = document.documentElement
      const state = window as Window & { __lrSawLaunchFade?: boolean; __lrShellAtFade?: string }
      state.__lrSawLaunchFade = root.getAttribute('data-app-launch') === 'fade'
      const watch = new MutationObserver(() => {
        if (root.getAttribute('data-app-launch') !== 'fade') return
        state.__lrSawLaunchFade = true
        const shell = document.querySelector('.site-shell')
        state.__lrShellAtFade = shell instanceof HTMLElement ? getComputedStyle(shell).visibility : 'missing'
      })
      watch.observe(root, { attributes: true, attributeFilter: ['data-app-launch'] })
    })
    const early = await readLaunchPaint(page)
    if (early.overlay.top > 0.5 || early.overlay.left > 0.5) {
      fail(`Launch overlay did not start at the viewport origin: ${JSON.stringify(early.overlay)}.`)
    }
    if (early.overlay.bottom + 0.5 < early.viewport.height || early.overlay.right + 0.5 < early.viewport.width) {
      fail(
        `Launch overlay left a gap: overlay=${JSON.stringify(early.overlay)} viewport=${JSON.stringify(early.viewport)}.`,
      )
    }
    const splashCenter = { x: early.viewport.width / 2, y: early.viewport.height / 2 }
    if (Math.abs(early.rose.x - splashCenter.x) > 1 || Math.abs(early.rose.y - splashCenter.y) > 1) {
      fail(
        `Launch rose center ${early.rose.x.toFixed(2)},${early.rose.y.toFixed(2)} missed splash center ${splashCenter.x},${splashCenter.y}.`,
      )
    }
    if (early.launchState === '1' && early.shellVisibility !== 'hidden') {
      fail(`Home shell stayed visible during launch: visibility=${early.shellVisibility}.`)
    }
    const started = Date.now()
    for (const at of FRAME_MS) {
      const wait = Math.max(0, at - (Date.now() - started))
      if (wait) await page.waitForTimeout(wait)
      const file = path.join(dir, `frame-${String(at).padStart(4, '0')}.png`)
      await screenshotPage(page, file)
      frames.push(file)
    }
    await page.waitForFunction(
      () => {
        const state = window as Window & { __lrSawLaunchFade?: boolean }
        const launch = document.documentElement.getAttribute('data-app-launch')
        return Boolean(state.__lrSawLaunchFade) || launch === 'fade' || launch === 'done'
      },
      { timeout: 8_000 },
    )
    const fading = await page.evaluate(() => {
      const state = window as Window & { __lrSawLaunchFade?: boolean; __lrShellAtFade?: string }
      const shell = document.querySelector('.site-shell')
      return {
        sawFade: Boolean(state.__lrSawLaunchFade),
        shellAtFade: state.__lrShellAtFade ?? null,
        shellNow: shell instanceof HTMLElement ? getComputedStyle(shell).visibility : 'missing',
        launch: document.documentElement.getAttribute('data-app-launch'),
      }
    })
    if (!fading.sawFade && fading.launch !== 'done') {
      fail('Launch overlay never started its fade.')
    }
    if (fading.shellAtFade === 'hidden' || (fading.shellAtFade == null && fading.shellNow === 'hidden')) {
      fail('Home shell stayed hidden after the launch fade started.')
    }
    const first = frames[0]
    if (!first) fail('Launch capture wrote no frames.')
    const corner = await sampleRgb(first, 8, 8)
    if (corner.r > 40 || corner.g > 40 || corner.b > 40) {
      fail(`Launch first frame was not dark: rgb(${corner.r}, ${corner.g}, ${corner.b}).`)
    }
    const bottom = await sampleRgb(first, 8, Math.max(0, (await page.viewportSize()?.height ?? 844) * 3 - 8))
    if (bottom.r > 40 || bottom.g > 40 || bottom.b > 40) {
      fail(`Launch first frame showed a light gap at the bottom: rgb(${bottom.r}, ${bottom.g}, ${bottom.b}).`)
    }
    const diff = await meanAbsDiff(SPLASH, first)
    console.log(
      `splash vs first overlay mean=${diff.mean.toFixed(4)} over8=${(diff.overRatio * 100).toFixed(4)}%`,
    )
    if (diff.mean > 8) {
      fail(`Splash vs first overlay mean abs diff ${diff.mean.toFixed(4)} exceeded 8.`)
    }
    const strip = await writeFrameStrip(frames, path.join(dir, 'launch-frame-strip.png'))
    console.log(strip)
  } finally {
    await context.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
