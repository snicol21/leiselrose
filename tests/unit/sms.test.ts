import { afterEach, describe, expect, it } from 'vitest'
import { formatDateTime } from '../../src/lib/analytics'
import { isSmsConfigured } from '../../src/lib/sms'
import { inviteSmsBody, isStopMessage, isTapHintReply, receiptSmsBody, referralAdminSmsBody, reminderSmsBody } from '../../src/lib/sms-templates'
import { hashInviteToken, inviteTokensMatch, createInviteToken } from '../../src/lib/invites'

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL
const REMINDER_WHEN = '2026-12-26T18:00:00.000Z'

function withProductionAppUrl<T>(fn: () => T): T {
  process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
  try {
    return fn()
  } finally {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  }
}

describe('sms templates and invite-only helpers', () => {
  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  })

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
    const invite = inviteSmsBody('https://leiselrose.com/login', { firstName: 'Sarah' })
    expect(invite).toBe(
      'Hi Sarah! Leisel invited you to her website Leisel Rose, where you can see your nail sets, receipts, and friend invite link. Reply OK to get your sign-in link. Reply STOP to opt out.',
    )
    expect(invite).not.toMatch(/https?:|www\.|leiselrose\.com|\/login|\u2014/)
    expect(invite.length).toBeLessThanOrEqual(306)
    expect(reminderSmsBody(REMINDER_WHEN)).toContain('reminder')
    expect(receiptSmsBody('tok_123', 'Peach set')).toContain('/receipt/tok_123')
    expect(
      referralAdminSmsBody({
        admin: { firstName: 'Leisel' },
        referrerName: 'Sarah',
        friendName: 'Maya',
        studioUrl: 'https://leiselrose.com/studio/clients',
      }),
    ).toContain('Review it in Studio')
  })

  it('personalizes appointment reminders with a first name and omits planned style', () => {
    const when = formatDateTime(REMINDER_WHEN)
    const named = reminderSmsBody(REMINDER_WHEN, { firstName: 'Sarah', lastName: 'Lane' })
    expect(named).toBe(
      `Hi Sarah! Just a reminder from Leisel Rose: see you ${when} for your nail appointment. Reply STOP to opt out.`,
    )
    expect(named).not.toContain('Gel Polish')
    expect(named).not.toContain('Gel-X')
    expect(named).not.toContain('planned')
    expect(named).not.toContain('Venmo')
  })

  it('falls back to a blank greeting on reminders when first name is missing', () => {
    const when = formatDateTime(REMINDER_WHEN)
    expect(reminderSmsBody(REMINDER_WHEN, { firstName: '   ', displayName: '' })).toBe(
      `Hi! Just a reminder from Leisel Rose: see you ${when} for your nail appointment. Reply STOP to opt out.`,
    )
    expect(reminderSmsBody(REMINDER_WHEN, { displayName: 'Sarah Lane' })).toBe(
      `Hi Sarah! Just a reminder from Leisel Rose: see you ${when} for your nail appointment. Reply STOP to opt out.`,
    )
  })

  it('personalizes finished set receipts with a first name and set title', () => {
    withProductionAppUrl(() => {
      expect(receiptSmsBody('tok_123', 'Peach set', { firstName: 'Sarah' })).toBe(
        'Hi Sarah! Your "Peach set" set from Leisel Rose is ready. View your photos and receipt here: https://leiselrose.com/receipt/tok_123 To pay, tap Pay with Venmo on your receipt or Venmo @Leisel-Nicol. Love your nails? Share your friend invite link anytime from your page. Link not tappable? Reply OK. Reply STOP to opt out.',
      )
    })
  })

  it('uses new set copy on receipts when the title is missing', () => {
    withProductionAppUrl(() => {
      expect(receiptSmsBody('tok_123', '  ', { firstName: 'Sarah' })).toBe(
        'Hi Sarah! Your new set from Leisel Rose is ready. View your photos and receipt here: https://leiselrose.com/receipt/tok_123 To pay, tap Pay with Venmo on your receipt or Venmo @Leisel-Nicol. Love your nails? Share your friend invite link anytime from your page. Link not tappable? Reply OK. Reply STOP to opt out.',
      )
      expect(receiptSmsBody('tok_123', null, { firstName: 'Sarah' })).toBe(
        'Hi Sarah! Your new set from Leisel Rose is ready. View your photos and receipt here: https://leiselrose.com/receipt/tok_123 To pay, tap Pay with Venmo on your receipt or Venmo @Leisel-Nicol. Love your nails? Share your friend invite link anytime from your page. Link not tappable? Reply OK. Reply STOP to opt out.',
      )
    })
  })

  it('falls back to a blank greeting on receipts when first name is missing', () => {
    withProductionAppUrl(() => {
      expect(receiptSmsBody('tok_123', 'Peach set')).toBe(
        'Hi! Your "Peach set" set from Leisel Rose is ready. View your photos and receipt here: https://leiselrose.com/receipt/tok_123 To pay, tap Pay with Venmo on your receipt or Venmo @Leisel-Nicol. Love your nails? Share your friend invite link anytime from your page. Link not tappable? Reply OK. Reply STOP to opt out.',
      )
      expect(receiptSmsBody('tok_123', null, { firstName: '   ', displayName: '' })).toBe(
        'Hi! Your new set from Leisel Rose is ready. View your photos and receipt here: https://leiselrose.com/receipt/tok_123 To pay, tap Pay with Venmo on your receipt or Venmo @Leisel-Nicol. Love your nails? Share your friend invite link anytime from your page. Link not tappable? Reply OK. Reply STOP to opt out.',
      )
    })
  })

  it('hashes invite tokens and rejects mismatches', () => {
    const token = createInviteToken()
    const hash = hashInviteToken(token)
    expect(inviteTokensMatch(token, hash)).toBe(true)
    expect(inviteTokensMatch('other-token', hash)).toBe(false)
  })
})

describe('tap hint reply', () => {
  it('recognizes an OK reply and ignores other text', () => {
    expect(isTapHintReply('OK')).toBe(true)
    expect(isTapHintReply(' okay! ')).toBe(true)
    expect(isTapHintReply('ok thanks so much')).toBe(false)
    expect(isTapHintReply('STOP')).toBe(false)
  })
})
