import 'dotenv/config'
import {
  applyVerifyEnv,
  fail,
  launchChromium,
  newPhoneContext,
  resolveVerifyBase,
  stopProcess,
} from './verify-lib'

const PORT = process.env.LOOKBOOK_CONTROLS_PORT || '3014'

type Box = { top: number; bottom: number; left: number; right: number; height: number }

function boxesShareRow(left: Box, right: Box) {
  const overlap = Math.min(left.bottom, right.bottom) - Math.max(left.top, right.top)
  return overlap >= Math.min(left.height, right.height) * 0.6
}

async function main() {
  const started = Date.now()
  const env = applyVerifyEnv(process.env)
  const { base, server } = await resolveVerifyBase(
    env,
    PORT,
    'Production build is missing for the lookbook controls check.',
  )
  const browser = await launchChromium()
  try {
    const context = await newPhoneContext(browser)
    const page = await context.newPage()
    await page.goto(`${base}/lookbook`, { waitUntil: 'load' })
    await page.locator('#lookbook-search').waitFor({ timeout: 15_000 })
    await page.locator('.lookbook-grid .card, .empty-state').first().waitFor({ timeout: 15_000 })

    const layout = (await page.evaluate(`(() => {
      const read = (selector) => {
        const node = document.querySelector(selector);
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height };
      };
      return {
        browser: read('.lookbook-browser'),
        controls: read('.lookbook-controls'),
        filters: read('.lookbook-filters-toggle'),
        sort: read('.lookbook-sort'),
        count: read('.lookbook-count'),
        search: read('#lookbook-search'),
        colorsToggle: Boolean(document.querySelector('.lookbook-colors-toggle')),
        sortRow: Boolean(document.querySelector('.lookbook-sort-row')),
      };
    })()`)) as {
      browser: Box | null
      controls: Box | null
      filters: Box | null
      sort: Box | null
      count: Box | null
      search: Box | null
      colorsToggle: boolean
      sortRow: boolean
    }

    if (!layout.browser || !layout.controls || !layout.filters || !layout.sort || !layout.count || !layout.search) {
      fail('Lookbook controls row is missing search, Filters, sort, or the count line.')
    }
    if (layout.colorsToggle) fail('Lookbook still shows a separate Colors toggle.')
    if (layout.sortRow) fail('Lookbook still shows the old sort row.')
    if (layout.filters.top < layout.search.bottom - 1) fail('Filters sit above the search field.')
    if (!boxesShareRow(layout.filters, layout.sort)) fail('Filters and sort do not share one row.')
    if (layout.filters.left < layout.browser.left - 1 || layout.sort.right > layout.browser.right + 1) {
      fail('Filters or sort overflow the lookbook container.')
    }
    if (layout.filters.right > layout.sort.left + 1) fail('Filters and sort overlap.')
    if (Math.abs(layout.filters.height - 44) > 2) fail(`Filters height is ${layout.filters.height}px.`)
    if (Math.abs(layout.sort.height - 44) > 2) fail(`Sort toggle height is ${layout.sort.height}px.`)
    if (layout.count.top < layout.controls.bottom - 1) fail('The results count is not below the control row.')

    const newest = page.getByRole('radio', { name: 'Newest' })
    const loved = page.getByRole('radio', { name: 'Most loved' })
    if ((await newest.getAttribute('aria-checked')) !== 'true') fail('Newest is not selected by default.')

    const firstBefore = await page.locator('.lookbook-grid .card h2, .lookbook-grid .card h3').first().textContent()
    await loved.click()
    await page.waitForURL(/sort=loved/, { timeout: 8_000 })
    if ((await loved.getAttribute('aria-checked')) !== 'true') fail('Most loved did not become selected.')
    if ((await newest.getAttribute('aria-checked')) !== 'false') fail('Newest stayed selected after Most loved.')
    const firstAfter = await page.locator('.lookbook-grid .card h2, .lookbook-grid .card h3').first().textContent()
    if (firstBefore && firstAfter && firstBefore === firstAfter) {
      const titles = (await page.locator('.lookbook-grid .card').evaluateAll(
        ` (cards) => cards.map((card) => card.textContent || '') `,
      )) as string[]
      if (titles.length > 1) {
        await newest.click()
        await page.waitForFunction(() => !location.search.includes('sort=loved'))
        const restored = await page.locator('.lookbook-grid .card').first().textContent()
        await loved.click()
        await page.waitForURL(/sort=loved/, { timeout: 8_000 })
        const resorted = await page.locator('.lookbook-grid .card').first().textContent()
        if (restored && resorted && restored === resorted && titles.length > 1) {
          fail('Toggling sort did not change the first lookbook card.')
        }
      }
    }

    await page.goto(`${base}/lookbook`, { waitUntil: 'load' })
    await page.getByRole('button', { name: 'Filters' }).click()
    const panel = page.locator('#lookbook-filter-panel.is-open')
    await panel.waitFor({ timeout: 8_000 })
    const colors = panel.getByRole('region', { name: 'Colors' }).or(panel.locator('[aria-label="Colors"]'))
    await colors.first().waitFor({ timeout: 8_000 })
    const colorButton = colors.locator('button[aria-pressed]').first()
    if ((await colorButton.count()) === 0) fail('Colors is not reachable inside the Filters sheet.')
    await colorButton.click()
    await page.waitForFunction(() => location.search.includes('color='), { timeout: 8_000 })
    const badge = page.locator('.lookbook-filters-badge')
    await badge.waitFor({ timeout: 8_000 })
    const badgeText = (await badge.textContent())?.trim()
    if (badgeText !== '1') fail(`Filters badge showed ${badgeText || 'nothing'} after selecting one color.`)

    await context.close()
  } finally {
    await browser.close()
    stopProcess(server)
  }

  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  console.log(`verify:lookbook-controls finished in ${seconds}s`)
  if (Date.now() - started > 120_000) fail('verify:lookbook-controls took longer than 2 minutes.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
