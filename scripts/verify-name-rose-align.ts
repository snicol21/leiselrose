import 'dotenv/config'
import { getPayload } from 'payload'
import sharp from 'sharp'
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
const CENTER_TOLERANCE = 3
const STEM_ABOVE_BASELINE = 2
const DPR = 3

type AlignReport = {
  route: string
  name: string
  stemAboveBaseline: number
  bloomBelowCap: number
  centerDelta: number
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

function isIvory(r: number, g: number, b: number) {
  return r > 200 && g > 190 && b > 180
}

function isPeach(r: number, g: number, b: number) {
  return r > 180 && g > 120 && g < 210 && b > 110 && b < 200 && r > g + 15
}

async function collectReports(page: import('@playwright/test').Page, selector: string) {
  const count = await page.locator(selector).count()
  const reports: Array<Omit<AlignReport, 'route'>> = []
  for (let index = 0; index < count; index += 1) {
    const heading = page.locator(selector).nth(index)
    if (!(await heading.locator('.client-bud-bloom').count())) continue
    await heading.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'nearest' }))
    await heading.locator('.client-bud-bloom').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const name = ((await heading.textContent()) || '').trim()
    const buffer = await heading.screenshot({ animations: 'disabled' })
    const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const ivoryRows: Array<{ y: number; count: number }> = []
    const peachRows: number[] = []
    for (let y = 0; y < info.height; y += 1) {
      let ivory = 0
      let peach = 0
      for (let x = 0; x < info.width; x += 1) {
        const i = (y * info.width + x) * 4
        const r = data[i] ?? 0
        const g = data[i + 1] ?? 0
        const b = data[i + 2] ?? 0
        if (isIvory(r, g, b)) ivory += 1
        if (isPeach(r, g, b)) peach += 1
      }
      if (ivory > 4) ivoryRows.push({ y, count: ivory })
      if (peach > 1) peachRows.push(y)
    }
    if (!ivoryRows.length) fail(`${name} heading crop showed no name pixels.`)
    if (!peachRows.length) fail(`${name} heading crop showed no rose pixels.`)
    const maxIvory = Math.max(...ivoryRows.map((row) => row.count))
    const capTop = ivoryRows.find((row) => row.count >= maxIvory * 0.2)?.y ?? ivoryRows[0]?.y ?? 0
    const baselineRow = [...ivoryRows].reverse().find((row) => row.count >= maxIvory * 0.45)
    const baseline = baselineRow?.y ?? ivoryRows[ivoryRows.length - 1]?.y ?? 0
    const bloomTop = peachRows[0] ?? 0
    const stemBottom = peachRows[peachRows.length - 1] ?? 0
    reports.push({
      name,
      stemAboveBaseline: (baseline - stemBottom) / DPR,
      bloomBelowCap: (bloomTop - capTop) / DPR,
      centerDelta: ((bloomTop + stemBottom) / 2 - (capTop + baseline) / 2) / DPR,
    })
  }
  return reports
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
      const clientReports = await collectReports(page, '.client-card h2.client-name-heading')
      if (!clientReports.length) fail('Studio clients showed no name rose.')
      const badgeCard = page.locator('.client-card').filter({ hasText: 'Integration Staff' })
      if (!(await badgeCard.locator('.client-bud-bloom').count()) || !(await badgeCard.locator('.admin-client-badge').count())) {
        fail('Admin client card is missing the name rose or Admin badge.')
      }
      for (const report of clientReports) reports.push({ route: '/studio/clients', ...report })

      await page.locator('#client-search').fill('Test Client')
      const testClientLink = page.getByRole('link', { name: 'Test Client', exact: true })
      await testClientLink.first().waitFor()
      const clientHref = await testClientLink.first().getAttribute('href')
      if (!clientHref) fail('Studio clients did not expose a client history link.')

      await page.goto(`${base}${clientHref}`, { waitUntil: 'domcontentloaded' })
      await page.locator('h1.client-name-heading').first().waitFor()
      const detailReports = await collectReports(page, 'h1.client-name-heading')
      if (!detailReports.length) fail('Client detail heading showed no name rose.')
      for (const report of detailReports) reports.push({ route: clientHref, ...report })

      await page.goto(`${base}${clientHref}/preview`, { waitUntil: 'domcontentloaded' })
      await page.locator('h1 .client-name-heading').first().waitFor()
      const previewReports = await collectReports(page, 'h1 .client-name-heading')
      if (!previewReports.length) fail('Client preview heading showed no name rose.')
      for (const report of previewReports) reports.push({ route: `${clientHref}/preview`, ...report })

      const clientToken = await readTestLoginToken(base, 'client')
      const clientContext = await newPhoneContext(browser)
      await clientContext.addCookies([{ name: 'payload-token', value: clientToken, url: base }])
      const clientPage = await clientContext.newPage()
      await clientPage.goto(`${base}/my-nails`, { waitUntil: 'domcontentloaded' })
      await clientPage.locator('h1 .client-name-heading').first().waitFor()
      const myNails = await collectReports(clientPage, 'h1 .client-name-heading')
      if (!myNails.length) fail('My nails heading showed no name rose.')
      for (const report of myNails) reports.push({ route: '/my-nails', ...report })
      await clientContext.close()
      await context.close()

      for (const report of reports) {
        if (report.stemAboveBaseline > STEM_ABOVE_BASELINE || report.stemAboveBaseline < -1) {
          fail(
            `${report.route} ${report.name} rose stem is ${report.stemAboveBaseline.toFixed(2)}px from the text baseline.`,
          )
        }
        if (report.bloomBelowCap < 0) {
          fail(
            `${report.route} ${report.name} rose bloom sits ${Math.abs(report.bloomBelowCap).toFixed(2)}px above cap height.`,
          )
        }
        if (Math.abs(report.centerDelta) > CENTER_TOLERANCE) {
          fail(
            `${report.route} ${report.name} rose center is ${report.centerDelta.toFixed(2)}px from the caps center.`,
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
