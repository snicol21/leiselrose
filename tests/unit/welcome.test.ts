import { describe, expect, it } from 'vitest'
import { welcomeInviteSmsBody } from '../../src/lib/sms-templates'
import { canClientSignIn, clientInviteStatus, clientInviteStatusLabel, welcomeInviteMessage } from '../../src/lib/invite-status'
import { hasWelcomeInviteContact, placeholderEmailForPhone } from '../../src/lib/phone'

describe('welcome invite helpers', () => {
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
    const message = welcomeInviteMessage({ phone: '+15555550101' })
    expect(message).toContain('https://leiselrose.com/login')
    expect(message).toContain('6-digit code')
    expect(message).toContain('Add to Home Screen')
    expect(welcomeInviteSmsBody({ phone: '+15555550101' })).toContain('leiselrose.com/login')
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
