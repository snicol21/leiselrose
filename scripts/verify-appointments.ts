import 'dotenv/config'
import {
  applyVerifyEnv,
  fail,
  openStaffPhoneSession,
  resolveVerifyBase,
  stopProcess,
  tapSize,
  waitForPaintedPage,
} from './verify-lib'

const PORT = process.env.APPOINTMENTS_PORT || '3015'
const DATE_HEADLINE = /^(Today|Tomorrow)?\s*[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2} · \d{1,2}:\d{2} (AM|PM)$/
const CLIENT_HISTORY_HREF = /^\/studio\/clients\/\d+$/

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const { base, server } = await resolveVerifyBase(env, PORT, 'pnpm build failed before the appointments check.')
  try {
    const { browser, context, page } = await openStaffPhoneSession(base)
    try {
      await page.goto(`${base}/studio/appointments`, { waitUntil: 'domcontentloaded' })
      await waitForPaintedPage(page)
      await page.locator('.appointment-card').first().waitFor({ timeout: 15_000 })

      const cards = page.locator('.appointment-card')
      const count = await cards.count()
      if (!count) fail('No appointment cards were visible at 390px.')

      for (let index = 0; index < count; index += 1) {
        const card = cards.nth(index)
        const headline = ((await card.locator('.appointment-when').innerText()) || '').replace(/\s+/g, ' ').trim()
        if (!DATE_HEADLINE.test(headline) && !/\b\d{1,2}:\d{2} (AM|PM)\b/.test(headline)) {
          fail(`Appointment card ${index + 1} is missing a date headline. Saw "${headline}".`)
        }
        const buttons = card.locator('button:visible')
        const buttonCount = await buttons.count()
        if (buttonCount > 2) {
          fail(`Appointment card ${index + 1} shows ${buttonCount} buttons, expected at most 2.`)
        }
        const nameLink = card.locator('a.appointment-client-link')
        const nameText = card.locator('span.appointment-client')
        if ((await nameLink.count()) > 0) {
          const href = await nameLink.first().getAttribute('href')
          if (!href || !CLIENT_HISTORY_HREF.test(href)) {
            fail(`Appointment card ${index + 1} client name href was "${href || ''}", expected /studio/clients/{id}.`)
          }
          await tapSize(nameLink.first(), `Appointment card ${index + 1} client name`)
        } else if ((await nameText.count()) === 0) {
          fail(`Appointment card ${index + 1} is missing the client name.`)
        }
      }

      const historyLink = page.locator('a.appointment-client-link[href^="/studio/clients/"]').first()
      if ((await historyLink.count()) === 0) fail('No appointment card linked a client name to client history.')
      const historyHref = await historyLink.getAttribute('href')
      if (!historyHref || !CLIENT_HISTORY_HREF.test(historyHref)) {
        fail(`Appointment client history href was "${historyHref || ''}".`)
      }

      await page.evaluate(() => {
        const root = document.querySelector('[data-scroll-root]')
        if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
          root.scrollTo(0, root.scrollHeight)
          return
        }
        window.scrollTo(0, document.documentElement.scrollHeight)
      })
      const savedScroll = await page.evaluate(() => {
        const root = document.querySelector('[data-scroll-root]')
        if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
          return root.scrollTop
        }
        return window.scrollY
      })
      await historyLink.evaluate((node) => {
        if (node instanceof HTMLElement) node.click()
      })
      await page.waitForURL((url) => CLIENT_HISTORY_HREF.test(url.pathname), { timeout: 15_000 })
      await waitForPaintedPage(page)
      if (!page.url().includes(historyHref)) {
        fail(`Client name did not open ${historyHref}. Landed on ${page.url()}.`)
      }
      const openedAt = await page.evaluate(() => {
        const root = document.querySelector('[data-scroll-root]')
        if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
          return root.scrollTop
        }
        return window.scrollY
      })
      if (openedAt > 8) fail(`Client history opened at scrollY ${openedAt}, expected the top.`)
      await page.goBack()
      await page.waitForURL((url) => url.pathname === '/studio/appointments', { timeout: 15_000 })
      await waitForPaintedPage(page)
      if (savedScroll >= 40) {
        const deadline = Date.now() + 8_000
        let restored = await page.evaluate(() => {
          const root = document.querySelector('[data-scroll-root]')
          if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
            return root.scrollTop
          }
          return window.scrollY
        })
        while (Date.now() < deadline && restored < savedScroll - 120) {
          await page.waitForTimeout(100)
          restored = await page.evaluate(() => {
            const root = document.querySelector('[data-scroll-root]')
            if (document.documentElement.classList.contains('studio-app-shell') && root instanceof HTMLElement) {
              return root.scrollTop
            }
            return window.scrollY
          })
        }
        if (restored < savedScroll - 120) {
          fail(`Back from client history restored scroll ${restored}, expected about ${savedScroll}.`)
        }
      }

      const edit = page.getByRole('button', { name: /Edit .+ appointment/ }).first()
      await edit.click()
      const sheet = page.getByRole('dialog', { name: 'Edit appointment' })
      await sheet.waitFor({ timeout: 8_000 })
      await sheet.evaluate(async (node) => {
        const animations = node.getAnimations({ subtree: true })
        await Promise.all(animations.map((animation) => animation.finished.catch(() => undefined)))
      })
      await sheet.getByLabel('Date and time').waitFor()
      await sheet.getByLabel('Planned style').waitFor()
      await sheet.getByLabel('Notes').waitFor()
      const save = sheet.getByRole('button', { name: 'Save changes' })
      await save.waitFor()
      if (!(await save.isDisabled())) fail('Save changes should stay disabled until the appointment is edited.')
      const sheetHistory = sheet.getByRole('link', { name: 'Client history' })
      if ((await sheetHistory.count()) === 0) fail('Edit appointment sheet is missing the Client history link.')
      const sheetHref = await sheetHistory.getAttribute('href')
      if (!sheetHref || !CLIENT_HISTORY_HREF.test(sheetHref)) {
        fail(`Edit sheet Client history href was "${sheetHref || ''}".`)
      }
      await tapSize(sheetHistory, 'Edit sheet Client history')
      await sheet.getByRole('button', { name: 'Close' }).click()
      await sheet.waitFor({ state: 'hidden', timeout: 8_000 })
      const editFocused = await edit.evaluate((node) => node === document.activeElement)
      if (!editFocused) fail('Focus did not return to Edit after closing the appointment sheet.')

      await edit.click()
      await sheet.waitFor({ timeout: 8_000 })
      await sheet.getByRole('link', { name: 'Client history' }).click()
      await page.waitForURL((url) => CLIENT_HISTORY_HREF.test(url.pathname), { timeout: 15_000 })
      await waitForPaintedPage(page)
      if (!CLIENT_HISTORY_HREF.test(new URL(page.url()).pathname)) {
        fail(`Sheet Client history did not open a client page. Landed on ${page.url()}.`)
      }
      await context.close()
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`verify:appointments finished in ${seconds}s`)
    if (Date.now() - started > 120_000) fail('verify:appointments took longer than 2 minutes.')
  } finally {
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
