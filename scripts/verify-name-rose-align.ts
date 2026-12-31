import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { INTEGRATION_STAFF_EMAIL } from '../src/lib/integration-fixtures'
import {
  applyVerifyEnv,
  fail,
  launchChromium,
  newPhoneContext,
  readTestLoginToken,
  resolveVerifyBase,
  stopProcess,
} from './verify-lib'

const PORT = process.env.NAME_ROSE_ALIGN_PORT || '3013'
const CENTER_TOLERANCE = 2
const BASELINE_TOLERANCE = 1

type AlignReport = {
  route: string
  name: string
  centerDelta: number
  belowBaseline: number
}

async function ensureAdminClientBadge() {
  const payload = await getPayload({ config })
  const staff = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: INTEGRATION_STAFF_EMAIL } },
  })
  const user = staff.docs[0]
  if (!user) fail('Integration staff is missing. Run pnpm seed:integration.')
  const previous = user.alsoClient === true
  if (!previous) {
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      data: { alsoClient: true },
    })
  }
  return {
    async restore() {
      if (!previous) {
        await payload.update({
          collection: 'users',
          id: user.id,
          overrideAccess: true,
          data: { alsoClient: false },
        })
      }
      await payload.db.destroy?.()
    },
  }
}

async function collectReports(page: import('@playwright/test').Page) {
  await page.evaluate(() => document.fonts.ready)
  return (await page.evaluate(`(() => {
    const reports = [];
    const roses = [...document.querySelectorAll('.client-bud-bloom')];
    for (const rose of roses) {
      const heading = rose.closest('h1, h2, h3');
      if (!heading) throw new Error('Name rose is missing a heading.');
      const nameNode = heading.querySelector('a, .client-history-link') || heading;
      const style = getComputedStyle(nameNode);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      const cap = ctx.measureText('H').actualBoundingBoxAscent;
      const marker = document.createElement('span');
      marker.style.cssText = 'display:inline-block;width:0;height:0;overflow:hidden;vertical-align:baseline';
      nameNode.appendChild(marker);
      const baseline = marker.getBoundingClientRect().top;
      marker.remove();
      const svg = rose.querySelector('svg') || rose;
      const box = svg.getBoundingClientRect();
      reports.push({
        name: (nameNode.textContent || heading.textContent || '').trim(),
        centerDelta: (box.top + box.height / 2) - (baseline - cap / 2),
        belowBaseline: box.bottom - baseline,
      });
    }
    return reports;
  })()`)) as Array<{ name: string; centerDelta: number; belowBaseline: number }>
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv()
  Object.assign(process.env, env)
  const fixture = await ensureAdminClientBadge()
  const { base, server } = await resolveVerifyBase(env, PORT, 'pnpm build failed before the name rose alignment check.')
  try {
    const token = await readTestLoginToken(base, 'staff')
    const browser = await launchChromium()
    try {
      const context = await newPhoneContext(browser)
      await context.addCookies([{ name: 'payload-token', value: token, url: base }])
      const page = await context.newPage()
      const reports: AlignReport[] = []

      await page.goto(`${base}/studio/clients`, { waitUntil: 'domcontentloaded' })
      await page.locator('.client-card h2').first().waitFor()
      const clientReports = await collectReports(page)
      if (!clientReports.length) fail('Studio clients showed no name rose.')
      const badgeCard = page.locator('.client-card').filter({ hasText: 'Integration Staff' })
      if (!(await badgeCard.locator('.client-bud-bloom').count()) || !(await badgeCard.locator('.admin-client-badge').count())) {
        fail('Admin client card is missing the name rose or Admin badge.')
      }
      for (const report of clientReports) reports.push({ route: '/studio/clients', ...report })

      const clientHref = await page.locator('a.client-history-link').first().getAttribute('href')
      if (!clientHref) fail('Studio clients did not expose a client history link.')

      const extraRoutes = [
        '/studio/admins',
        clientHref,
        `${clientHref}/preview`,
      ]
      for (const route of extraRoutes) {
        await page.goto(`${base}${route}`, { waitUntil: 'domcontentloaded' })
        await page.locator('h1, h2').first().waitFor()
        const found = await collectReports(page)
        for (const report of found) reports.push({ route, ...report })
      }

      const clientToken = await readTestLoginToken(base, 'client')
      const clientContext = await newPhoneContext(browser)
      await clientContext.addCookies([{ name: 'payload-token', value: clientToken, url: base }])
      const clientPage = await clientContext.newPage()
      await clientPage.goto(`${base}/my-nails`, { waitUntil: 'domcontentloaded' })
      await clientPage.locator('h1').first().waitFor()
      const myNails = await collectReports(clientPage)
      for (const report of myNails) reports.push({ route: '/my-nails', ...report })
      await clientContext.close()
      await context.close()

      for (const report of reports) {
        if (Math.abs(report.centerDelta) > CENTER_TOLERANCE) {
          fail(
            `${report.route} ${report.name} rose center is ${report.centerDelta.toFixed(2)}px from the name cap-height center.`,
          )
        }
        if (report.belowBaseline > BASELINE_TOLERANCE) {
          fail(
            `${report.route} ${report.name} rose extends ${report.belowBaseline.toFixed(2)}px below the text baseline.`,
          )
        }
      }
    } finally {
      await browser.close()
    }

    const seconds = ((Date.now() - started) / 1000).toFixed(1)
    console.log(`verify:name-rose-align finished in ${seconds}s`)
    if (Date.now() - started > 120_000) fail('verify:name-rose-align took longer than 2 minutes.')
  } finally {
    await fixture.restore()
    stopProcess(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
