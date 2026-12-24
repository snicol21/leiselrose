import { describe, expect, it } from 'vitest'
import { isSmsConfigured } from '../../src/lib/sms'
import { inviteSmsBody, isStopMessage, receiptSmsBody, reminderSmsBody } from '../../src/lib/sms-templates'
import { hashInviteToken, inviteTokensMatch, createInviteToken } from '../../src/lib/invites'

describe('sms templates and invite-only helpers', () => {
  it('treats missing Twilio env as dry-run capable', () => {
    const original = {
      sid: process.env.TWILIO_ACCOUNT_SID,
      token: process.env.TWILIO_AUTH_TOKEN,
      from: process.env.TWILIO_FROM_NUMBER,
    }
    delete process.env.TWILIO_ACCOUNT_SID
    delete process.env.TWILIO_AUTH_TOKEN
    delete process.env.TWILIO_FROM_NUMBER
    expect(isSmsConfigured()).toBe(false)
    process.env.TWILIO_ACCOUNT_SID = original.sid
    process.env.TWILIO_AUTH_TOKEN = original.token
    process.env.TWILIO_FROM_NUMBER = original.from
  })

  it('recognizes STOP keywords and keeps templates friendly', () => {
    expect(isStopMessage('STOP')).toBe(true)
    expect(isStopMessage('stopall')).toBe(true)
    expect(isStopMessage('hello')).toBe(false)
    expect(inviteSmsBody('https://leiselrose.com/invite/abc')).toContain('single-use')
    expect(reminderSmsBody('2026-12-26T18:00:00.000Z', 'Gel-X')).toContain('reminder')
    expect(receiptSmsBody('tok_123', 'Peach set')).toContain('/receipt/tok_123')
  })

  it('hashes invite tokens and rejects mismatches', () => {
    const token = createInviteToken()
    const hash = hashInviteToken(token)
    expect(inviteTokensMatch(token, hash)).toBe(true)
    expect(inviteTokensMatch('other-token', hash)).toBe(false)
  })
})
