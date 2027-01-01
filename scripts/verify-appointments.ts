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

const PORT = process.env.APPOINTMENTS_PORT || '3015'
const DATE_HEADLINE = /^(Today|Tomorrow)?\s*[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2} · \d{1,2}:\d{2} (AM|PM)$/

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const { base, server } = await resolveVerifyBase(env, PORT, 'pnpm build failed before the appointments check.')
  try {
    const token = await readTestLoginToken(base, 'staff')
    const browser = await launchWebkit()
    try {
      const context = await newPhoneContext(browser)
      await context.addCookies([{ name: 'payload-token', value: token, url: base }])
      const page = await context.newPage()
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
      }

      const edit = page.getByRole('button', { name: /Edit .+ appointment/ }).first()
      await edit.click()
      const sheet = page.getByRole('dialog', { name: 'Edit appointment' })
      await sheet.waitFor({ timeout: 8_000 })
      await sheet.getByLabel('Date and time').waitFor()
      await sheet.getByLabel('Planned style').waitFor()
      await sheet.getByLabel('Notes').waitFor()
      const save = sheet.getByRole('button', { name: 'Save changes' })
      await save.waitFor()
      if (!(await save.isDisabled())) fail('Save changes should stay disabled until the appointment is edited.')
      await sheet.getByRole('button', { name: 'Close' }).click()
      await sheet.waitFor({ state: 'hidden', timeout: 8_000 })
      const editFocused = await edit.evaluate((node) => node === document.activeElement)
      if (!editFocused) fail('Focus did not return to Edit after closing the appointment sheet.')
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
