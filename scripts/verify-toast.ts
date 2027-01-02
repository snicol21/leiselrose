import 'dotenv/config'
import {
  applyVerifyEnv,
  fail,
  launchWebkit,
  newPhoneContext,
  readTestLoginToken,
  resolveVerifyBase,
  stopProcess,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.TOAST_PORT || '3014'
const SET_PATH = '/studio/sets/1'

type Box = { top: number; right: number; bottom: number; left: number; width: number; height: number }

function overlaps(a: Box, b: Box) {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
}

async function visibleBox(page: import('@playwright/test').Page, selector: string) {
  return page.evaluate((sel) => {
    const node = document.querySelector(sel)
    if (!(node instanceof HTMLElement)) return null
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return null
    const box = node.getBoundingClientRect()
    if (box.width < 1 || box.height < 1) return null
    return {
      top: box.top,
      right: box.right,
      bottom: box.bottom,
      left: box.left,
      width: box.width,
      height: box.height,
    }
  }, selector)
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const { base, server } = await resolveVerifyBase(env, PORT, 'pnpm build failed before the toast check.')
  try {
    const token = await readTestLoginToken(base, 'staff')
    const browser = await launchWebkit()
    try {
      const context = await newPhoneContext(browser, { standalone: true })
      await context.addCookies([{ name: 'payload-token', value: token, url: base }])
      const page = await context.newPage()
      await page.goto(`${base}${SET_PATH}`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(page)
      const title = page.locator('#title')
      await title.waitFor()
      const original = await title.inputValue()
      await page.evaluate(() => {
        const root = document.querySelector('[data-scroll-root]')
        if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
          root.scrollTo(0, 520)
          return
        }
        window.scrollTo(0, 520)
      })
      await page.locator('.back-to-top.is-visible').waitFor({ timeout: 8_000 })
      await title.fill(`${original}a`)
      await page.getByRole('button', { name: 'Save changes' }).last().click()
      const toast = page.locator('.toast')
      await toast.waitFor({ timeout: 15_000 })
      await page.locator('.back-to-top.is-visible').waitFor({ timeout: 8_000 })
      await page.waitForFunction(() => {
        const btn = document.querySelector('.back-to-top')
        return btn instanceof HTMLElement && getComputedStyle(btn).opacity === '1'
      })
      await page.waitForTimeout(260)

      const toastBox = await visibleBox(page, '.toast')
      const headerBox = await visibleBox(page, '.site-header')
      const backBox = await visibleBox(page, '.floating-back')
      const topBox = await visibleBox(page, '.back-to-top')
      const navBox = await visibleBox(page, '.studio-nav')
      const stackParent = await page.evaluate(() => document.querySelector('.toast-stack')?.parentElement?.tagName ?? '')
      const viewport = page.viewportSize()
      if (!toastBox || !headerBox || !viewport) fail('Save toast or header was missing after saving a set.')
      if (stackParent !== 'BODY') fail(`Toast stack parent is ${stackParent}, expected BODY.`)
      if (toastBox.top + 1 < headerBox.bottom) {
        fail(`Toast top ${toastBox.top.toFixed(1)} overlaps the header bottom ${headerBox.bottom.toFixed(1)}.`)
      }
      if (toastBox.top > viewport.height * 0.2) {
        fail(`Toast top ${toastBox.top.toFixed(1)} is below the top 20% of the ${viewport.height}px viewport.`)
      }
      if (backBox && overlaps(toastBox, backBox)) fail('Toast overlaps the floating back button.')
      if (topBox && overlaps(toastBox, topBox)) fail('Toast overlaps the back-to-top button.')
      if (navBox && overlaps(toastBox, navBox)) fail('Toast overlaps the Studio nav.')

      await title.click()
      const titleFocused = await title.evaluate((node) => node === document.activeElement)
      if (!titleFocused) fail('A tap on the set title field failed while the toast was visible.')
      if (!(await toast.count())) fail('The toast disappeared after tapping a page control beside it.')

      await toast.click()
      await toast.waitFor({ state: 'detached', timeout: 2_000 })

      await title.fill(original)
      await page.getByRole('button', { name: 'Save changes' }).last().click()
      await page.locator('.toast').waitFor({ timeout: 15_000 })
      await page.locator('.toast').click()
      await context.close()
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`verify:toast finished in ${seconds}s`)
    if (Date.now() - started > 120_000) fail('verify:toast took longer than 2 minutes.')
  } finally {
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
