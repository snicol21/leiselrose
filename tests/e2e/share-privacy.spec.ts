import { expect, test } from '@playwright/test'

const PRIVATE_MARKERS = [
  'Avery Lane',
  'Jordan Miles',
  'Riley Chen',
  '@example.com',
  '+1555555',
  'Demo studio note',
  'Private payment note',
  'Charged $65',
  'tip $10',
  '$65.00',
  '$80.00',
  '$40.00',
  'priceCents',
  'tipCents',
  'paymentNotes',
]

test('public share page and OG tags never leak client or payment details', async ({ page, request }) => {
  const lookbook = await request.get('/api/public/lookbook')
  expect(lookbook.ok()).toBeTruthy()
  const payload = await lookbook.json()
  const set = payload.sets?.[0]
  expect(set?.id).toBeTruthy()

  const api = await request.get(`/api/public/sets/${set.id}`)
  expect(api.ok()).toBeTruthy()
  const shared = await api.json()
  const serialized = JSON.stringify(shared)
  for (const marker of PRIVATE_MARKERS) {
    expect(serialized).not.toContain(marker)
  }

  const response = await page.goto(`/sets/${set.id}`, { waitUntil: 'networkidle' })
  expect(response?.ok()).toBeTruthy()
  const html = await page.content()
  for (const marker of PRIVATE_MARKERS) {
    expect(html).not.toContain(marker)
  }
  await expect(page.getByRole('heading', { name: set.title })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Browse the lookbook' })).toBeVisible()

  const ogTitle = await page.locator('meta[property="og:title"]').getAttribute('content')
  const ogDescription = await page.locator('meta[property="og:description"]').getAttribute('content')
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content')
  const ogSite = await page.locator('meta[property="og:site_name"]').getAttribute('content')
  expect(ogTitle || '').toContain(set.title)
  expect(ogSite || '').toBe('Leisel Rose')
  expect(ogImage || '').toBeTruthy()
  expect(ogImage || '').toMatch(/opengraph-image/)
  for (const marker of PRIVATE_MARKERS) {
    expect(`${ogTitle} ${ogDescription} ${ogImage}`).not.toContain(marker)
  }

  const ogResponse = await request.get(ogImage || '')
  expect(ogResponse.ok()).toBeTruthy()
  expect(ogResponse.headers()['content-type'] || '').toContain('image/png')
})
