import { describe, expect, it } from 'vitest'
import { generateLoginCode, hashLoginCode, loginCodesMatch, OTP_MISMATCH_ERROR } from '../../src/lib/otp'
import { loginCodeSmsBody, inviteSmsBody } from '../../src/lib/sms-templates'
import { SESSION_MAX_AGE_SECONDS } from '../../src/lib/constants'

describe('passwordless login helpers', () => {
  it('generates a 6-digit code and stores only a hash', () => {
    const code = generateLoginCode()
    expect(code).toMatch(/^\d{6}$/)
    const hash = hashLoginCode(code)
    expect(hash).not.toBe(code)
    expect(loginCodesMatch(code, hash)).toBe(true)
    expect(loginCodesMatch('000000', hash)).toBe(code === '000000')
  })

  it('uses WebOTP-friendly SMS copy and a 90-day session', () => {
    expect(loginCodeSmsBody('123456')).toContain('123456')
    expect(loginCodeSmsBody('123456')).toContain('@leiselrose.com #123456')
    expect(inviteSmsBody('https://leiselrose.com/login')).toContain('https://leiselrose.com/login')
    expect(inviteSmsBody('https://leiselrose.com/login').endsWith('https://leiselrose.com/login')).toBe(true)
    expect(inviteSmsBody('https://leiselrose.com/login')).not.toMatch(/Reply OK/i)
    expect(SESSION_MAX_AGE_SECONDS).toBe(90 * 24 * 60 * 60)
  })

  it('uses friendly wrong-code copy', () => {
    expect(OTP_MISMATCH_ERROR).toBe("That code didn't match. Try again.")
  })
})
