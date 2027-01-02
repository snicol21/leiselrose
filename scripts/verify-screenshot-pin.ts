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

type PinSnap = {
  innerHeight: number
  navGap: number
  scrollY: number
  healerShown: number
  restoreScrolls: number
  layoutReads: number
}

type KeyboardSnap = {
  innerHeight: number
  visualHeight: number
  offsetTop: number
  inset: number
  navGap: number | null
}

async function installProbe(page: import('@playwright/test').Page) {
  await page.evaluate(`(() => {
    window.__lrScreenshotPin = { healerShown: 0, restoreScrolls: 0, layoutReads: 0, scrollReads: 0 }
    const healer = document.querySelector('.fixed-chrome-heal')
    if (healer instanceof HTMLElement) {
      Object.defineProperty(healer.style, 'display', {
        configurable: true,
        get() { return this.getPropertyValue('display') },
        set(value) {
          if (String(value) === 'block') window.__lrScreenshotPin.healerShown += 1
          this.setProperty('display', String(value))
        },
      })
    }
    const original = window.scrollTo.bind(window)
    window.scrollTo = (...args) => {
      const first = args[0]
      if (first && typeof first === 'object' && first.behavior === 'instant') {
        window.__lrScreenshotPin.restoreScrolls += 1
      }
      return original(...args)
    }
    const nav = document.querySelector('.studio-nav')
    if (nav instanceof HTMLElement) {
      const read = nav.getBoundingClientRect.bind(nav)
      nav.getBoundingClientRect = () => {
        window.__lrScreenshotPin.layoutReads += 1
        return read()
      }
    }
    window.addEventListener('scroll', () => {
      window.__lrScreenshotPin.scrollReads = window.__lrScreenshotPin.layoutReads
    }, { passive: true })
  })()`)
}

async function measurePin(page: import('@playwright/test').Page): Promise<PinSnap> {
  return page.evaluate(`(() => {
    const nav = document.querySelector('.studio-nav')
    const probe = window.__lrScreenshotPin || { healerShown: 0, restoreScrolls: 0, layoutReads: 0 }
    return {
      innerHeight: window.innerHeight,
      navGap: nav instanceof HTMLElement ? window.innerHeight - nav.getBoundingClientRect().bottom : 999,
      scrollY: window.scrollY,
      healerShown: probe.healerShown,
      restoreScrolls: probe.restoreScrolls,
      layoutReads: probe.layoutReads,
    }
  })()`)
}

async function measureKeyboard(page: import('@playwright/test').Page): Promise<KeyboardSnap> {
  return page.evaluate(`(() => {
    const nav = document.querySelector('.studio-nav')
    const visual = window.visualViewport
    const visualHeight = visual ? visual.height : window.innerHeight
    return {
      innerHeight: window.innerHeight,
      visualHeight,
      offsetTop: visual ? visual.offsetTop : 0,
      inset: Math.max(0, window.innerHeight - visualHeight),
      navGap: nav instanceof HTMLElement ? window.innerHeight - nav.getBoundingClientRect().bottom : null,
    }
  })()`)
}

function assertPinned(snap: PinSnap, label: string) {
  if (Math.abs(snap.navGap) > 2) {
    fail(`${label} studio nav bottom gap ${snap.navGap.toFixed(1)}px was more than 2px from the viewport bottom.`)
  }
}

async function assertScrollEndsKeepScrollY(
  page: import('@playwright/test').Page,
  route: string,
) {
  await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
  await waitForPaintedPage(page)
  await installProbe(page)
  for (let step = 1; step <= 20; step += 1) {
    await page.evaluate(`window.scrollTo(0, ${step * 36})`)
    await page.waitForTimeout(160)
    const before = await page.evaluate('window.scrollY')
    const readsBeforeScroll = await page.evaluate(
      '(window.__lrScreenshotPin && window.__lrScreenshotPin.layoutReads) || 0',
    )
    await page.evaluate(`window.dispatchEvent(new Event('scroll'))`)
    const readsDuringScroll = await page.evaluate(
      '(window.__lrScreenshotPin && window.__lrScreenshotPin.layoutReads) || 0',
    )
    if (readsDuringScroll !== readsBeforeScroll) {
      fail(`${route} idle heal read layout during the scroll event itself.`)
    }
    await page.evaluate(`(() => {
      window.dispatchEvent(new Event('scrollend'))
      window.visualViewport?.dispatchEvent(new Event('scroll'))
      window.visualViewport?.dispatchEvent(new Event('resize'))
    })()`)
    await page.waitForTimeout(160)
    const after = await page.evaluate('window.scrollY')
    if (after !== before) {
      fail(`${route} scrollY changed from ${before} to ${after} after idle scroll-end ${step}.`)
    }
  }
  const probe = (await page.evaluate('window.__lrScreenshotPin')) as {
    healerShown?: number
    restoreScrolls?: number
  } | null
  if (!probe || (probe.healerShown ?? 0) > 0) {
    fail(`${route} idle heal showed the viewport healer ${probe?.healerShown ?? 'unknown'} times while chrome stayed pinned.`)
  }
  if ((probe.restoreScrolls ?? 0) > 0) {
    fail(`${route} idle heal restored window scroll ${probe.restoreScrolls} times while chrome stayed pinned.`)
  }
}

async function simulateShiftedViewport(page: import('@playwright/test').Page) {
  await page.evaluate(`(() => {
    const nav = document.querySelector('.studio-nav')
    const back = document.querySelector('.floating-back')
    const top = document.querySelector('.back-to-top')
    const vv = window.visualViewport
    const shift = 96
    window.__lrShift = { offsetTop: shift }
    if (vv) {
      Object.defineProperty(vv, 'offsetTop', {
        configurable: true,
        get: () => window.__lrShift.offsetTop,
      })
    }
    const original = window.scrollTo.bind(window)
    window.scrollTo = (...args) => {
      const first = args[0]
      if (first && typeof first === 'object' && first.behavior === 'instant') {
        window.__lrShift.offsetTop = 0
        if (nav instanceof HTMLElement) nav.style.bottom = ''
        if (back instanceof HTMLElement) back.style.bottom = ''
        if (top instanceof HTMLElement) top.style.bottom = ''
      }
      return original(...args)
    }
    if (nav instanceof HTMLElement) nav.style.bottom = shift + 'px'
    if (back instanceof HTMLElement) back.style.bottom = 'calc(' + shift + 'px + var(--studio-tabbar-height, 64px))'
    if (top instanceof HTMLElement) top.style.bottom = 'calc(' + shift + 'px + var(--studio-tabbar-height, 64px))'
    window.dispatchEvent(new Event('touchend'))
    vv?.dispatchEvent(new Event('scroll'))
    vv?.dispatchEvent(new Event('resize'))
    window.dispatchEvent(new Event('scrollend'))
  })()`)
}

async function keyboardFlow(
  page: import('@playwright/test').Page,
  selector: string,
) {
  const before = await measureKeyboard(page)
  await page.locator(selector).scrollIntoViewIfNeeded()
  await page.locator(selector).focus()
  await page.waitForTimeout(250)
  const focused = await measureKeyboard(page)
  await page.evaluate(`(() => {
    const vv = window.visualViewport
    if (!vv) return
    Object.defineProperty(vv, 'height', { configurable: true, get: () => 520 })
    vv.dispatchEvent(new Event('resize'))
    vv.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('scrollend'))
  })()`)
  await page.waitForTimeout(200)
  const keyboard = await measureKeyboard(page)
  const probeWhileFocused = (await page.evaluate('window.__lrScreenshotPin || { healerShown: 0, restoreScrolls: 0 }')) as {
    healerShown?: number
    restoreScrolls?: number
  }
  await page.evaluate(`(() => {
    const vv = window.visualViewport
    if (!vv) return
    Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight })
  })()`)
  await page.locator(selector).blur()
  await page.waitForTimeout(900)
  const blurred = await measureKeyboard(page)
  return { before, focused, keyboard, blurred, probeWhileFocused }
}

async function main() {
  const started = Date.now()
  await waitForAppReady()
  const storage = staffStoragePath()
  if (!existsSync(storage)) fail('Staff storage state is missing. Run pnpm verify:login.')

  const browser = await launchWebkit()
  const staff = await newPhoneContext(browser, { standalone: true, storageState: storage })
  const guest = await newPhoneContext(browser, { standalone: true })
  const page = await staff.newPage()
  const loginPage = await guest.newPage()
  try {
    await assertScrollEndsKeepScrollY(page, '/studio/earnings')
    await assertScrollEndsKeepScrollY(page, '/lookbook')

    await page.goto(`${VERIFY_BASE_URL}/studio`, { waitUntil: 'load' })
    await waitForPaintedPage(page)
    await page.locator('.studio-nav').waitFor({ timeout: 10_000 })
    await installProbe(page)
    assertPinned(await measurePin(page), 'initial studio home')

    await page.evaluate(`window.dispatchEvent(new Event('touchstart'))`)
    await page.evaluate(`(() => {
      const nav = document.querySelector('.studio-nav')
      if (nav instanceof HTMLElement) nav.style.bottom = '96px'
    })()`)
    await page.waitForTimeout(200)
    const duringTouch = await measurePin(page)
    if (duringTouch.navGap < 80) {
      fail(`Studio nav re-pinned during an active touch, gap ${duringTouch.navGap.toFixed(1)}px.`)
    }
    if (duringTouch.healerShown > 0 || duringTouch.restoreScrolls > 0) {
      fail('Idle heal ran during an active touch.')
    }
    await page.evaluate(`window.dispatchEvent(new Event('touchend'))`)
    await page.evaluate(`(() => {
      const nav = document.querySelector('.studio-nav')
      if (nav instanceof HTMLElement) nav.style.bottom = ''
    })()`)

    await simulateShiftedViewport(page)
    await page.waitForTimeout(900)
    const healed = await measurePin(page)
    assertPinned(healed, 'after shifted visual viewport heal')
    if (healed.restoreScrolls < 1 && healed.healerShown < 1) {
      fail('Shifted visual viewport did not restore scroll or show the viewport healer.')
    }

    await page.goto(`${VERIFY_BASE_URL}/studio/appointments`, { waitUntil: 'load' })
    await waitForPaintedPage(page)
    await page.getByRole('button', { name: '+ Add appointment' }).click()
    await page.locator('#plannedStyle').waitFor({ timeout: 10_000 })
    await installProbe(page)
    const appointment = await keyboardFlow(page, '#plannedStyle')
    if (appointment.before.navGap == null || Math.abs(appointment.before.navGap) > 2) {
      fail(`Appointment form nav gap started at ${appointment.before.navGap}.`)
    }
    if (appointment.focused.navGap == null || Math.abs(appointment.focused.navGap) > 2) {
      fail(`Appointment form nav gap while focused was ${appointment.focused.navGap}.`)
    }
    if (appointment.blurred.navGap == null || Math.abs(appointment.blurred.navGap) > 2) {
      fail(`Appointment form nav gap after blur was ${appointment.blurred.navGap}.`)
    }
    if (appointment.before.inset !== 0 || appointment.focused.inset !== 0 || appointment.blurred.inset !== 0) {
      fail('Appointment form keyboard inset changed from the main baseline of 0px in Playwright WebKit.')
    }
    if ((appointment.probeWhileFocused.healerShown ?? 0) > 0 || (appointment.probeWhileFocused.restoreScrolls ?? 0) > 0) {
      fail('Idle heal ran while the appointment field was focused.')
    }
    if (appointment.keyboard.visualHeight !== 520) {
      fail(`Appointment keyboard visual viewport height was ${appointment.keyboard.visualHeight}, expected 520.`)
    }

    await loginPage.goto(`${VERIFY_BASE_URL}/login`, { waitUntil: 'load' })
    await waitForPaintedPage(loginPage)
    await loginPage.locator('#phone').waitFor({ timeout: 10_000 })
    await installProbe(loginPage)
    const login = await keyboardFlow(loginPage, '#phone')
    if (login.before.navGap != null || login.focused.navGap != null || login.blurred.navGap != null) {
      fail('Login unexpectedly mounted Studio nav.')
    }
    if (login.before.inset !== 0 || login.focused.inset !== 0 || login.blurred.inset !== 0) {
      fail('Login phone keyboard inset changed from the main baseline of 0px in Playwright WebKit.')
    }
    if ((login.probeWhileFocused.healerShown ?? 0) > 0 || (login.probeWhileFocused.restoreScrolls ?? 0) > 0) {
      fail('Idle heal ran while the login phone field was focused.')
    }
  } finally {
    await staff.close()
    await guest.close()
    await browser.close()
  }

  const elapsedMs = Date.now() - started
  const seconds = (elapsedMs / 1000).toFixed(1)
  if (elapsedMs > 120_000) fail(`verify:screenshot-pin exceeded 120s at ${seconds}s.`)
  console.log(`verify:screenshot-pin ok in ${seconds}s`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
