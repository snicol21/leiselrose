import 'dotenv/config'
import { VERIFY_BASE_URL, fail, launchChromium, newPhoneContext, waitForAppReady } from './verify-lib'

const ROUTES = ['/', '/about', '/privacy', '/sms-policy', '/terms', '/lookbook', '/login'] as const

function expectedOrder(count: number) {
  return Array.from({ length: count }, (_, index) => (index % 2 === 0 ? 'vine' : 'alt'))
}

async function main() {
  await waitForAppReady()
  const browser = await launchChromium()
  const context = await newPhoneContext(browser)
  const page = await context.newPage()
  try {
    for (const route of ROUTES) {
      await page.goto(`${VERIFY_BASE_URL}${route}`, { waitUntil: 'load' })
      const order = await page.locator('.rose-vine-divider:not(.rose-vine-placeholder)').evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-divider')),
      )
      if (order.length < 1) fail(`${route} rendered no heading dividers.`)
      const expected = expectedOrder(order.length)
      if (order.join(',') !== expected.join(',')) {
        fail(`${route} divider order ${order.join(',')} did not match ${expected.join(',')}.`)
      }
      console.log(`${route} ${order.join(' ')}`)
    }
  } finally {
    await context.close()
    await browser.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
