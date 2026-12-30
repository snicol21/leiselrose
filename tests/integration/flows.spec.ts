import { expect, test } from '@playwright/test'
import {
  INTEGRATION_CLIENT_EMAIL,
  INTEGRATION_CLIENT_FIRST_NAME,
  INTEGRATION_CLIENT_PHONE,
  INTEGRATION_DISABLED_CLIENT_EMAIL,
  INTEGRATION_DISABLED_CLIENT_PASSWORD,
  INTEGRATION_OTHER_SET_TITLE,
  INTEGRATION_PRIVATE_SET_TITLE,
} from '../../src/lib/integration-fixtures'
import { clientOtpLogin, loadCredentials, staffLogin, tinyMp4, tinyPng } from './helpers'

test('login OTP formats a US phone, signs in, opens my-nails, and logout revokes the session', async ({
  page,
  playwright,
  baseURL,
}) => {
  await clientOtpLogin(page)
  await expect(page.getByRole('heading', { name: `Hi ${INTEGRATION_CLIENT_FIRST_NAME}` })).toBeVisible()
  await expect(page.getByText(INTEGRATION_PRIVATE_SET_TITLE)).toBeVisible()

  const cookies = await page.context().cookies()
  const session = cookies.find((cookie) => cookie.name === 'payload-token')
  expect(session?.value).toBeTruthy()

  await page.request.post('/api/auth/logout')
  await page.goto('/my-nails', { waitUntil: 'load' })
  await expect(page).toHaveURL(/\/login/)

  const isolated = await playwright.request.newContext({ baseURL })
  const reused = await isolated.get('/my-nails', {
    headers: { Cookie: `payload-token=${session?.value ?? ''}` },
  })
  const reusedHtml = await reused.text()
  expect(reusedHtml).not.toContain(`Hi ${INTEGRATION_CLIENT_FIRST_NAME}`)
  expect(reusedHtml).toContain('Sign in')
  await isolated.dispose()
})

test('email OTP dry-run captures the personalized sign-in message', async ({ request }) => {
  const requested = await request.post('/api/auth/otp/request', {
    data: { email: INTEGRATION_CLIENT_EMAIL },
  })
  expect(requested.ok()).toBeTruthy()
  const captured = await request.get(
    `/api/test/outbound?to=${encodeURIComponent(INTEGRATION_CLIENT_EMAIL)}&channel=email&kind=login`,
  )
  expect(captured.ok()).toBeTruthy()
  const data = (await captured.json()) as { latest?: { body?: string }; code?: string | null }
  expect(data.code).toMatch(/^\d{6}$/)
  expect(data.latest?.body).toContain(`Your Leisel Rose sign-in code is ${data.code}`)
})

test('staff can create, upload, edit, range-serve, and delete a set', async ({ request }) => {
  await staffLogin(request)

  const created = await request.post('/api/studio/sets', {
    multipart: {
      title: `ITEST Mutation ${Date.now()}`,
      price: '42',
      tip: '5',
      photos: {
        name: 'itest-upload.png',
        mimeType: 'image/png',
        buffer: tinyPng(),
      },
    },
  })
  expect(created.ok(), await created.text()).toBeTruthy()
  const createdBody = (await created.json()) as { id: number }
  expect(createdBody.id).toBeGreaterThan(0)

  const uploaded = await request.post(`/api/studio/sets/${createdBody.id}/photos`, {
    multipart: {
      photos: {
        name: 'itest-upload.mp4',
        mimeType: 'video/mp4',
        buffer: tinyMp4(),
      },
      posters: {
        name: 'itest-upload-poster.png',
        mimeType: 'image/png',
        buffer: tinyPng(),
      },
    },
  })
  expect(uploaded.ok(), await uploaded.text()).toBeTruthy()

  const detail = await request.get(`/api/studio/sets/${createdBody.id}`)
  expect(detail.ok()).toBeTruthy()
  const set = (await detail.json()) as {
    set: { title: string; updatedAt: string; photos: Array<{ url?: string | null; filename?: string | null }> }
  }
  const mediaUrl = set.set.photos.find((photo) => photo.url)?.url
  expect(mediaUrl).toBeTruthy()

  if (!mediaUrl) throw new Error('Expected a media URL on the created set')
  const ranged = await request.get(mediaUrl, {
    headers: { Range: 'bytes=0-1023' },
  })
  expect(ranged.status()).toBe(206)
  expect(ranged.headers()['x-content-type-options']).toBe('nosniff')

  const edited = await request.patch(`/api/studio/sets/${createdBody.id}`, {
    data: {
      title: `${set.set.title} edited`,
      completedAt: new Date().toISOString().slice(0, 10),
      price: '45',
      tip: '6',
      tags: [],
      updatedAt: set.set.updatedAt,
    },
  })
  expect(edited.ok(), await edited.text()).toBeTruthy()
  const editedBody = (await edited.json()) as { set: { title: string } }
  expect(editedBody.set.title).toContain('edited')

  const removed = await request.delete(`/api/studio/sets/${createdBody.id}`)
  expect(removed.ok()).toBeTruthy()
})

test('rejects SVG uploads and hides Payload media from anonymous readers', async ({
  playwright,
  request,
  baseURL,
}) => {
  await staffLogin(request)
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
  )
  const rejected = await request.post('/api/studio/sets', {
    multipart: {
      title: 'ITEST SVG reject',
      price: '10',
      photos: {
        name: 'xss.svg',
        mimeType: 'image/svg+xml',
        buffer: svg,
      },
    },
  })
  expect([400, 415]).toContain(rejected.status())

  const anonymous = await playwright.request.newContext({ baseURL })
  const media = await anonymous.get('/api/media')
  expect(media.status()).toBe(403)
  await anonymous.dispose()
})

test('disabled client cannot log in and a client cannot open Studio or another client record', async ({
  browser,
  request,
}) => {
  const disabled = await request.post('/api/users/login', {
    data: {
      email: INTEGRATION_DISABLED_CLIENT_EMAIL,
      password: INTEGRATION_DISABLED_CLIENT_PASSWORD,
    },
  })
  expect(disabled.status()).toBe(401)

  const clientContext = await browser.newContext()
  const page = await clientContext.newPage()
  await clientOtpLogin(page)
  await page.goto('/studio', { waitUntil: 'load' })
  await expect(page).toHaveURL(/\/my-nails/)
  await expect(page.getByText(INTEGRATION_OTHER_SET_TITLE)).toHaveCount(0)

  const otherLookup = await page.request.get('/api/users?where[email][equals]=integration-other@test.leiselrose.local')
  const otherLookupText = await otherLookup.text()
  expect(otherLookupText).not.toContain('integration-other@test.leiselrose.local')
  expect(otherLookupText).not.toContain('+18015550198')

  const otherSets = await page.request.get('/api/nail-sets?where[title][equals]=ITEST Other Client Set')
  const otherSetsText = await otherSets.text()
  expect(otherSetsText).not.toContain('ITEST Other Client Set')

  const otherStudio = await page.request.get(`/api/studio/clients/${loadCredentials().otherClientId}`)
  expect(otherStudio.status()).toBe(401)

  await clientContext.close()
})

test('receipt share token works and strips PII', async ({ request }) => {
  await staffLogin(request)
  const sets = await request.get('/api/nail-sets?where[title][equals]=ITEST Private Receipt Set&limit=1')
  expect(sets.ok()).toBeTruthy()
  const payload = (await sets.json()) as {
    docs: Array<{
      id: number
      receiptShareToken?: string | null
      client?: { email?: string; phone?: string; firstName?: string } | number
    }>
  }
  const set = payload.docs[0]
  expect(set?.receiptShareToken).toBeTruthy()
  if (!set?.receiptShareToken) throw new Error('Expected a receipt share token')

  const receipt = await request.get(`/api/public/receipt/${set.receiptShareToken}`)
  expect(receipt.ok()).toBeTruthy()
  const body = await receipt.json()
  const serialized = JSON.stringify(body).toLowerCase()
  expect(serialized).not.toContain(INTEGRATION_CLIENT_EMAIL)
  expect(serialized).not.toContain(INTEGRATION_CLIENT_PHONE.toLowerCase())
  expect(serialized).not.toContain('test client')
  expect(serialized).not.toContain('8015550199')
  expect(body.receipt?.title).toBe(INTEGRATION_PRIVATE_SET_TITLE)
  expect(body.receipt?.priceCents).toBeGreaterThan(0)
})

