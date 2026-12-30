import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import type { NailSet, User } from '../../src/payload-types'
import { receiptSmsBody } from '../../src/lib/sms-templates'

const sendStudioSmsMock = vi.hoisted(() => vi.fn())
const requireStaffNailSet = vi.hoisted(() => vi.fn())

vi.mock('../../src/lib/sms', () => ({
  sendStudioSms: sendStudioSmsMock,
}))

vi.mock('@/lib/studio-route', () => ({
  requireStaffNailSet,
}))

vi.mock('../../src/components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import { POST } from '../../src/app/(frontend)/api/studio/sets/[id]/receipt/route'
import { SendReceiptButton } from '../../src/components/SendReceiptButton'
import { jsonError } from '../../src/lib/http'
import {
  RECEIPT_LINK_MISSING_REASON,
  loadStudioReceiptSmsState,
  receiptSmsButtonLabel,
  receiptSmsConfirmMessage,
  receiptSmsSentMessage,
  sendStudioSetReceiptSms,
} from '../../src/lib/studio-receipt-sms'

const ROOT = path.resolve(__dirname, '../..')
const EDIT_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/sets/[id]/page.tsx'), 'utf8')
const BUTTON = readFileSync(path.join(ROOT, 'src/components/SendReceiptButton.tsx'), 'utf8')
const STUDIO_LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/layout.tsx'), 'utf8')

const client = {
  id: 4,
  role: 'client',
  firstName: 'Elle',
  lastName: 'Long',
  displayName: 'Elle Long',
  phone: '+18015543307',
  smsOptIn: true,
  smsOptedOutAt: null,
} as User

const set = {
  id: 22,
  title: 'Peach set',
  receiptShareToken: 'tok_elle',
  client,
} as NailSet

function mockPayload(opts?: { previouslySent?: boolean; client?: User | null }): Payload {
  const current = opts?.client === undefined ? client : opts.client
  return {
    findByID: vi.fn(async () => current),
    find: vi.fn(async () => ({
      docs: opts?.previouslySent ? [{ id: 1 }] : [],
      totalDocs: opts?.previouslySent ? 1 : 0,
    })),
  } as unknown as Payload
}

describe('Studio set receipt SMS', () => {
  beforeEach(() => {
    sendStudioSmsMock.mockReset()
    requireStaffNailSet.mockReset()
    sendStudioSmsMock.mockResolvedValue({ status: 'dry_run', id: 3 })
    process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
  })

  it('uses the same receipt body, confirm copy, and sent confirmation', async () => {
    expect(receiptSmsConfirmMessage('Elle')).toBe('Text the receipt to Elle?')
    expect(receiptSmsSentMessage('+18015543307')).toBe('Receipt sent to (801) 554-3307')
    expect(receiptSmsButtonLabel(false)).toBe('Send receipt')
    expect(receiptSmsButtonLabel(true)).toBe('Resend receipt')

    const payload = mockPayload()
    const result = await sendStudioSetReceiptSms(payload, set)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.message).toBe('Receipt sent to (801) 554-3307')
      expect(result.buttonLabel).toBe('Resend receipt')
    }
    expect(sendStudioSmsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'receipt',
        body: receiptSmsBody('tok_elle', 'Peach set', {
          firstName: 'Elle',
          lastName: 'Long',
          displayName: 'Elle Long',
        }),
      }),
    )
  })

  it('shows the receipt block reason instead of sending', async () => {
    const blocked = { ...client, smsOptIn: false }
    const payload = mockPayload({ client: blocked })
    const state = await loadStudioReceiptSmsState(payload, { ...set, client: blocked })
    expect(state.blockReason).toBe('This client has not opted in to SMS.')
    const result = await sendStudioSetReceiptSms(payload, { ...set, client: blocked })
    expect(result).toEqual({
      ok: false,
      error: 'This client has not opted in to SMS.',
      statusCode: 400,
    })
    expect(sendStudioSmsMock).not.toHaveBeenCalled()
  })

  it('labels a previously sent receipt as Resend receipt', async () => {
    const payload = mockPayload({ previouslySent: true })
    const state = await loadStudioReceiptSmsState(payload, set)
    expect(state.previouslySent).toBe(true)
    expect(state.buttonLabel).toBe('Resend receipt')
    expect(state.blockReason).toBeNull()
  })

  it('blocks a set that has no receipt link', async () => {
    const payload = mockPayload()
    const state = await loadStudioReceiptSmsState(payload, { ...set, receiptShareToken: null })
    expect(state.blockReason).toBe(RECEIPT_LINK_MISSING_REASON)
  })

  it('requires staff auth on the receipt route', async () => {
    requireStaffNailSet.mockResolvedValue({
      error: jsonError('Studio access required.', 401),
      payload: null,
      set: null,
    })
    const response = await POST(new Request('http://localhost:3000/api/studio/sets/22/receipt'), {
      params: Promise.resolve({ id: '22' }),
    })
    expect(response.status).toBe(401)
    expect(sendStudioSmsMock).not.toHaveBeenCalled()
  })

  it('sends from the staff receipt route and returns the confirmation', async () => {
    requireStaffNailSet.mockResolvedValue({
      error: null,
      payload: mockPayload(),
      set,
    })
    const response = await POST(new Request('http://localhost:3000/api/studio/sets/22/receipt'), {
      params: Promise.resolve({ id: '22' }),
    })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        message: 'Receipt sent to (801) 554-3307',
        buttonLabel: 'Resend receipt',
      }),
    )
  })

  it('keeps the set page control secondary, staff-only, and confirm-gated', () => {
    expect(EDIT_PAGE).toContain('SendReceiptButton')
    expect(EDIT_PAGE).toContain('loadStudioReceiptSmsState')
    expect(EDIT_PAGE).toContain('className="studio-set-actions"')
    expect(EDIT_PAGE).toContain('className="studio-set-actions-row"')
    expect(EDIT_PAGE.indexOf('<SendReceiptButton')).toBeLessThan(EDIT_PAGE.indexOf('Client history'))
    expect(EDIT_PAGE.indexOf('Client history')).toBeLessThan(EDIT_PAGE.indexOf('<VenmoQrButton'))
    expect(EDIT_PAGE).not.toContain('className="hero-actions"')
    expect(BUTTON).toContain('btn btn-ghost')
    expect(BUTTON).toContain('ActionIcon name="send"')
    expect(BUTTON).not.toContain('btn-primary')
    expect(BUTTON).toContain('window.confirm(receiptSmsConfirmMessage(state.firstName))')
    expect(BUTTON).toContain('state.blockReason')
    expect(STUDIO_LAYOUT).toContain('if (!isStaff(user)) redirect')
    const html = renderToStaticMarkup(
      createElement(SendReceiptButton, {
        setId: 22,
        state: {
          blockReason: null,
          previouslySent: false,
          firstName: 'Elle',
          phoneDisplay: '(801) 554-3307',
          buttonLabel: 'Send receipt',
        },
      }),
    )
    expect(html).toContain('Send receipt')
    expect(html).toContain('btn-icon')
    const blocked = renderToStaticMarkup(
      createElement(SendReceiptButton, {
        setId: 22,
        state: {
          blockReason: 'This client has not opted in to SMS.',
          previouslySent: false,
          firstName: 'Elle',
          phoneDisplay: '(801) 554-3307',
          buttonLabel: 'Send receipt',
        },
      }),
    )
    expect(blocked).toContain('This client has not opted in to SMS.')
    expect(blocked).not.toContain('Send receipt')
  })
})
