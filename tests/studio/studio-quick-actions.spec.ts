import { expect, test, type Page } from '@playwright/test'

const NOTE = `ITEST swipe ${Date.now()}`

async function staffLogin(page: Page) {
  const response = await page.request.post('/api/test/login', { data: { as: 'staff' } })
  expect(response.ok()).toBeTruthy()
  const cookies = response.headers()['set-cookie'] || ''
  const token = cookies.match(/payload-token=([^;]+)/)?.[1]
  expect(token).toBeTruthy()
  await page.context().addCookies([
    {
      name: 'payload-token',
      value: token || '',
      url: 'http://localhost:3000',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ])
}

async function createSoonAppointment(page: Page) {
  const clients = await page.request.get('/api/studio/clients')
  expect(clients.ok()).toBeTruthy()
  const payload = (await clients.json()) as { clients?: Array<{ id: number; displayName?: string }> }
  const clientId =
    payload.clients?.find((client) => client.displayName === 'Test Client')?.id || payload.clients?.[0]?.id
  expect(clientId).toBeTruthy()
  const scheduledFor = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString()
  const created = await page.request.post('/api/studio/appointments', {
    data: {
      clientId,
      scheduledFor,
      plannedStyle: 'Swipe check',
      notes: NOTE,
    },
  })
  expect(created.ok()).toBeTruthy()
  const body = (await created.json()) as { id?: number }
  expect(body.id).toBeTruthy()
  return body.id as number
}

async function swipeCard(page: Page, appointmentId: number) {
  const card = page.locator(`[data-appointment-id="${appointmentId}"]`)
  await card.waitFor()
  const box = await card.boundingBox()
  expect(box).toBeTruthy()
  if (!box) return
  const y = box.y + Math.min(48, box.height / 2)
  const startX = box.x + box.width - 36
  await card.evaluate(
    (node, gesture) => {
      const front = node.closest('.appointment-swipe')?.querySelector('.appointment-swipe-front')
      if (!(front instanceof HTMLElement)) return
      const fire = (type: string, x: number, yPos: number) => {
        front.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: yPos,
            pointerId: 1,
            pointerType: 'touch',
            buttons: type === 'pointerup' ? 0 : 1,
          }),
        )
      }
      fire('pointerdown', gesture.startX, gesture.y)
      for (let step = 1; step <= 8; step += 1) {
        fire('pointermove', gesture.startX - step * 12, gesture.y)
      }
      fire('pointerup', gesture.startX - 96, gesture.y)
    },
    { startX, y },
  )
}

async function appointmentStatus(page: Page, appointmentId: number) {
  const response = await page.request.get('/api/studio/appointments')
  expect(response.ok()).toBeTruthy()
  const payload = (await response.json()) as {
    appointments?: Array<{ id: number; status: string; reminderSentAt?: string | null; notes?: string | null }>
  }
  return payload.appointments?.find((row) => row.id === appointmentId) || null
}

test.describe('studio swipe and earnings motion', () => {
  test.beforeEach(async ({ page }) => {
    await staffLogin(page)
  })

  test('swipe reveals actions and undo cancels the pending reminder', async ({ page }) => {
    const appointmentId = await createSoonAppointment(page)
    await page.goto('/studio/appointments')
    await swipeCard(page, appointmentId)
    const swipe = page.locator('.appointment-swipe.is-open')
    await expect(swipe.locator('.appointment-swipe-action', { hasText: 'Send reminder' })).toBeVisible()
    await expect(swipe.locator('.appointment-swipe-action', { hasText: 'Mark done' })).toBeVisible()
    await swipe.locator('.appointment-swipe-action', { hasText: 'Send reminder' }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.waitForTimeout(5600)
    const row = await appointmentStatus(page, appointmentId)
    expect(row?.reminderSentAt || null).toBeNull()
    const outbound = await page.request.get('/api/test/outbound?kind=reminder')
    expect(outbound.ok()).toBeTruthy()
    const messages = (await outbound.json()) as { messages?: Array<{ kind?: string; body?: string }> }
    const sent = (messages.messages || []).filter((item) => item.kind === 'reminder' && (item.body || '').includes('Swipe check'))
    expect(sent).toEqual([])
  })

  test('quick action commits after the undo window', async ({ page }) => {
    const appointmentId = await createSoonAppointment(page)
    await page.goto('/studio/appointments')
    const card = page.locator(`[data-appointment-id="${appointmentId}"]`)
    await card.getByRole('button', { name: 'Send reminder' }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await page.waitForTimeout(5600)
    const row = await appointmentStatus(page, appointmentId)
    expect(row?.reminderSentAt).toBeTruthy()
  })

  test('reduced motion shows final earnings instantly and values match', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/studio/earnings')
    const values = page.locator('[data-earnings-value]')
    await expect(values).toHaveCount(4)
    const labels = await values.evaluateAll((nodes) =>
      nodes.map((node) => ({
        final: node.getAttribute('data-earnings-value') || '',
        live: node.querySelector('span:last-child')?.textContent || '',
      })),
    )
    for (const label of labels) {
      expect(label.live).toBe(label.final)
      expect(label.final.length).toBeGreaterThan(0)
    }
    const api = await page.request.get('/api/studio/earnings')
    expect(api.ok()).toBeTruthy()
  })

  test('earnings count-up ends on the formatted amounts', async ({ page }) => {
    await page.goto('/studio/earnings')
    const values = page.locator('[data-earnings-value]')
    await expect(values).toHaveCount(4)
    await page.waitForTimeout(800)
    const labels = await values.evaluateAll((nodes) =>
      nodes.map((node) => ({
        final: node.getAttribute('data-earnings-value') || '',
        live: node.querySelector('span:last-child')?.textContent || '',
      })),
    )
    for (const label of labels) {
      expect(label.live).toBe(label.final)
    }
    await expect(page.locator('[data-earnings-chip]')).toBeVisible()
    await expect(page.locator('[data-earnings-bar]')).toHaveCount(0)
  })
})
