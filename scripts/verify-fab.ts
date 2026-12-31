import 'dotenv/config'
import { existsSync } from 'node:fs'
import {
  VERIFY_BASE_URL,
  fail,
  launchWebkit,
  newPhoneContext,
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

async function assertPinned(
  page: import('@playwright/test').Page,
  label: string,
  opts: { studio?: boolean } = {},
) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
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
  if (Math.abs(atBottom.footerGap) > 8) {
    fail(`${label} footer gap ${atBottom.footerGap.toFixed(1)}px left blank space below the footer.`)
  }
  if (opts.studio) {
    if (atBottom.navTop == null) fail(`${label} studio tabs were missing.`)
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

  await page.evaluate(() => window.scrollBy(0, -Math.min(360, window.scrollY)))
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

async function openRoute(page: import('@playwright/test').Page, route: string) {
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
  await waitForPaintedPage(page)
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const browser = await launchWebkit()
  const publicContext = await newPhoneContext(browser, { standalone: true })
  const publicPage = await publicContext.newPage()
  try {
    await openRoute(publicPage, '/lookbook')
    await assertPinned(publicPage, 'public lookbook')
    await openRoute(publicPage, '/login')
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
    await openRoute(staffPage, '/studio/sets')
    await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await assertPinned(staffPage, 'studio sets', { studio: true })
    await openRoute(staffPage, '/studio')
    await staffPage.locator('.studio-nav').waitFor({ timeout: 10_000 })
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
