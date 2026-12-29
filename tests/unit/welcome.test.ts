import { afterEach, describe, expect, it } from 'vitest'
import { welcomeInviteFallbackSmsBody, welcomeInviteSmsBody } from '../../src/lib/sms-templates'
import {
  canClientSignIn,
  clientInviteStatus,
  clientInviteStatusLabel,
  welcomeInviteFallbackMessage,
  welcomeInviteMessage,
} from '../../src/lib/invite-status'
import { welcomeLoginUrl } from '../../src/lib/otp'
import { hasWelcomeInviteContact, placeholderEmailForPhone } from '../../src/lib/phone'

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL

function withProductionAppUrl<T>(fn: () => T): T {
  process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
  try {
    return fn()
  } finally {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  }
}

describe('welcome invite helpers', () => {
  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  })

  it('blocks disabled clients and keeps admins able to sign in', () => {
    expect(canClientSignIn({ role: 'client', accountEnabled: false })).toBe(false)
    expect(canClientSignIn({ role: 'client', accountEnabled: true })).toBe(true)
    expect(canClientSignIn({ role: 'admin', accountEnabled: false })).toBe(true)
  })

  it('labels invite status and writes a concise welcome message', () => {
    expect(clientInviteStatus({ accountEnabled: false })).toBe('Not Invited')
    expect(clientInviteStatus({ accountEnabled: true, welcomeSentAt: '2026-12-25T00:00:00.000Z' })).toBe(
      'Invited',
    )
    expect(clientInviteStatus({ inviteAcceptedAt: '2026-12-25T00:00:00.000Z' })).toBe('Active')
    expect(clientInviteStatusLabel({ accountEnabled: false })).toBe('Not invited yet')
    withProductionAppUrl(() => {
      const loginUrl = welcomeLoginUrl()
      expect(loginUrl).toBe('https://leiselrose.com/login')
      const message = welcomeInviteMessage({ firstName: 'Sarah', loginUrl })
      expect(message).toBe(
        'Hi Sarah! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nTip: Tap the contact card to save this number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
      expect(welcomeInviteSmsBody({ firstName: 'Sarah', loginUrl })).toBe(message)
      expect(welcomeInviteFallbackMessage({ firstName: 'Sarah', loginUrl })).toBe(
        'Hi Sarah! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
      expect(welcomeInviteFallbackSmsBody({ firstName: 'Sarah', loginUrl })).toBe(
        welcomeInviteFallbackMessage({ firstName: 'Sarah', loginUrl }),
      )
      expect(message.endsWith(loginUrl)).toBe(true)
      expect(message).not.toMatch(/Reply OK|Add to Home Screen/i)
    })
  })

  it('personalizes the welcome SMS with a trimmed first name', () => {
    withProductionAppUrl(() => {
      expect(welcomeInviteSmsBody({ firstName: '  Sarah  ' })).toBe(
        'Hi Sarah! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nTip: Tap the contact card to save this number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
    })
  })

  it('falls back to the first word of a combined name when first name is missing', () => {
    withProductionAppUrl(() => {
      expect(welcomeInviteSmsBody({ displayName: 'Sarah Lane' })).toBe(
        'Hi Sarah! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nTip: Tap the contact card to save this number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
      expect(welcomeInviteSmsBody({ name: 'Sarah Lane' })).toContain('Hi Sarah!')
    })
  })

  it('uses a blank greeting when first name and full name are missing', () => {
    withProductionAppUrl(() => {
      expect(welcomeInviteSmsBody({ firstName: '   ', displayName: '' })).toBe(
        'Hi! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nTip: Tap the contact card to save this number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
      expect(welcomeInviteMessage({})).toBe(
        'Hi! Leisel invited you to her nail website, Leisel Rose Nails, to see your nail sets, receipts, and friend invite link. Sign in with this phone number.\n\nTip: Tap the contact card to save this number.\n\nReply STOP to opt out.\nhttps://leiselrose.com/login',
      )
    })
  })

  it('enables welcome send when a client has a phone, a real email, or both', () => {
    expect(hasWelcomeInviteContact({ phone: '+18015551234', email: null })).toBe(true)
    expect(
      hasWelcomeInviteContact({
        phone: '+18015551234',
        email: placeholderEmailForPhone('+18015551234'),
      }),
    ).toBe(true)
    expect(hasWelcomeInviteContact({ phone: null, email: 'client@example.com' })).toBe(true)
    expect(hasWelcomeInviteContact({ phone: '+18015551234', email: 'client@example.com' })).toBe(true)
  })

  it('disables welcome send when a client has neither a phone nor a real email', () => {
    expect(hasWelcomeInviteContact({ phone: null, email: null })).toBe(false)
    expect(hasWelcomeInviteContact({ phone: '', email: '' })).toBe(false)
    expect(
      hasWelcomeInviteContact({
        phone: null,
        email: 'phone-18015551234@clients.leiselrose.invalid',
      }),
    ).toBe(false)
  })
})
