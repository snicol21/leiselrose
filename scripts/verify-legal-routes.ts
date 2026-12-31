import 'dotenv/config'

const BASE = (process.env.PLAYWRIGHT_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)

const PAGES = [
  { path: '/privacy', heading: 'Privacy policy' },
  { path: '/terms', heading: 'Terms and photo permission' },
  { path: '/sms-policy', heading: 'SMS policy' },
] as const

const REDIRECTS = [
  { from: '/legal', to: '/privacy' },
  { from: '/privacy-policy', to: '/privacy' },
  { from: '/sms-terms', to: '/sms-policy' },
  { from: '/sms', to: '/sms-policy' },
] as const

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

async function get(path: string, redirect: RequestRedirect) {
  return fetch(`${BASE}${path}`, { redirect })
}

async function main() {
  const started = Date.now()

  for (const page of PAGES) {
    const response = await get(page.path, 'manual')
    if (response.status !== 200) fail(`${page.path} returned ${response.status}, expected 200.`)
    const html = await response.text()
    if (!html.includes(page.heading)) fail(`${page.path} is missing heading ${page.heading}.`)
    if (!html.includes(`rel="canonical"`) || !html.includes(page.path)) {
      fail(`${page.path} is missing a canonical URL.`)
    }
    console.log(`${page.path} 200 ${page.heading}`)
  }

  for (const hop of REDIRECTS) {
    const first = await get(hop.from, 'manual')
    if (first.status !== 308 && first.status !== 301) {
      fail(`${hop.from} returned ${first.status}, expected a permanent redirect.`)
    }
    const location = first.headers.get('location') || ''
    if (!location.endsWith(hop.to) && !location.includes(`${hop.to}?`)) {
      fail(`${hop.from} redirected to ${location || '(missing)'}, expected ${hop.to}.`)
    }
    const followed = await get(hop.from, 'follow')
    if (followed.status !== 200) fail(`${hop.from} follow returned ${followed.status}, expected 200.`)
    const landed = new URL(followed.url).pathname
    if (landed !== hop.to) fail(`${hop.from} landed on ${landed}, expected ${hop.to}.`)
    console.log(`${hop.from} -> ${hop.to}`)
  }

  const missing = await get('/this-route-should-still-404', 'manual')
  if (missing.status !== 404) fail(`Unknown path returned ${missing.status}, expected 404.`)
  console.log('/this-route-should-still-404 404')

  const sitemap = await get('/sitemap.xml', 'follow')
  if (sitemap.status !== 200) fail(`/sitemap.xml returned ${sitemap.status}, expected 200.`)
  const sitemapXml = await sitemap.text()
  for (const page of PAGES) {
    if (!sitemapXml.includes(page.path)) fail(`/sitemap.xml is missing ${page.path}.`)
  }
  if (sitemapXml.includes('/legal')) fail('/sitemap.xml still lists /legal.')
  console.log('/sitemap.xml lists the policy pages')

  const elapsed = Date.now() - started
  if (elapsed > 120_000) fail(`Legal route check took ${elapsed}ms, over the 2 minute limit.`)
  console.log(`verify-legal-routes finished in ${elapsed}ms`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
