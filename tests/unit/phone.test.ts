import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  formatPhoneDisplay,
  formatPhoneInput,
  formatPhoneInputChange,
  isPlaceholderEmail,
  normalizePhoneToE164,
  placeholderEmailForPhone,
  visibleEmail,
} from '../../src/lib/phone'

const ROOT = path.resolve(__dirname, '../..')

function typeDigits(digits: string): string[] {
  const seen: string[] = []
  let value = ''
  for (const digit of digits) {
    const next = `${value}${digit}`
    value = formatPhoneInputChange({
      previousValue: value,
      nextValue: next,
      selectionStart: next.length,
    }).value
    seen.push(value)
  }
  return seen
}

function backspaceFromEnd(value: string): string {
  const next = value.slice(0, -1)
  return formatPhoneInputChange({
    previousValue: value,
    nextValue: next,
    selectionStart: next.length,
  }).value
}

describe('phone-first client identity', () => {
  it('normalizes common US phone formats to E.164', () => {
    expect(normalizePhoneToE164('801-555-1234')).toBe('+18015551234')
    expect(normalizePhoneToE164('(801) 555-1234')).toBe('+18015551234')
    expect(normalizePhoneToE164('8015551234')).toBe('+18015551234')
    expect(normalizePhoneToE164('+18015551234')).toBe('+18015551234')
    expect(normalizePhoneToE164('+1 801 555 1234')).toBe('+18015551234')
    expect(normalizePhoneToE164('1-801-555-1234')).toBe('+18015551234')
  })

  it('keeps an explicit international country code instead of forcing +1', () => {
    expect(normalizePhoneToE164('+47 912 34 567')).toBe('+4791234567')
    expect(normalizePhoneToE164('+4791234567')).toBe('+4791234567')
    expect(normalizePhoneToE164('+44 7911 123456')).toBe('+447911123456')
    expect(normalizePhoneToE164('+47')).toBeNull()
  })

  it('builds a non-routable placeholder email and hides it from the UI', () => {
    const email = placeholderEmailForPhone('+18015551234')
    expect(email).toBe('phone-18015551234@clients.leiselrose.invalid')
    expect(isPlaceholderEmail(email)).toBe(true)
    expect(visibleEmail(email)).toBeNull()
    expect(visibleEmail('client@example.com')).toBe('client@example.com')
    expect(formatPhoneDisplay('+18015551234')).toBe('(801) 555-1234')
    expect(formatPhoneDisplay('+4791234567')).toBe('+4791234567')
  })
})

describe('live US phone input formatting', () => {
  it('formats digits as the user types', () => {
    expect(formatPhoneInput('')).toBe('')
    expect(typeDigits('8015543307')).toEqual([
      '8',
      '80',
      '801',
      '(801) 5',
      '(801) 55',
      '(801) 554',
      '(801) 554-3',
      '(801) 554-33',
      '(801) 554-330',
      '(801) 554-3307',
    ])
  })

  it('strips a leading US country code from paste or autofill', () => {
    expect(formatPhoneInput('+18015543307')).toBe('(801) 554-3307')
    expect(formatPhoneInput('18015543307')).toBe('(801) 554-3307')
    expect(formatPhoneInput('+1 (801) 554-3307')).toBe('(801) 554-3307')
    expect(formatPhoneInput('+1')).toBe('+1')
  })

  it('caps US input at 10 local digits', () => {
    expect(formatPhoneInput('8015543307999')).toBe('(801) 554-3307')
    expect(formatPhoneInput('+18015543307999')).toBe('(801) 554-3307')
  })

  it('shows a stored E.164 value as a formatted US number', () => {
    expect(formatPhoneInput('+18015543307')).toBe('(801) 554-3307')
    expect(formatPhoneInput('+18015551234')).toBe(formatPhoneDisplay('+18015551234'))
  })

  it('keeps an explicit non-US country code without US parentheses', () => {
    expect(formatPhoneInput('+')).toBe('+')
    expect(formatPhoneInput('+47')).toBe('+47')
    expect(formatPhoneInput('+47 912 34 567')).toBe('+4791234567')
    expect(formatPhoneInput('+4791234567')).toBe('+4791234567')
    expect(formatPhoneInput('+44 7911 123456')).toBe('+447911123456')
  })

  it('lets backspace remove digits without trapping on punctuation', () => {
    let value = formatPhoneInput('8015543307')
    expect(value).toBe('(801) 554-3307')

    value = backspaceFromEnd(value)
    expect(value).toBe('(801) 554-330')

    const withoutHyphen = formatPhoneInput('(801) 5543307', '(801) 554-3307')
    expect(withoutHyphen).toBe('(801) 553-307')
    expect(withoutHyphen.includes('(801) 554-3307')).toBe(false)

    const withoutParen = formatPhoneInput('(801 554', '(801) 554')
    expect(withoutParen).toBe('(805) 54')

    value = '(801) 554-3307'
    for (let step = 0; step < 10; step += 1) {
      const previous = value
      value = backspaceFromEnd(value)
      expect(value).not.toBe(previous)
    }
    expect(value).toBe('')
  })

  it('round-trips formatted UI values into normalizePhoneToE164', () => {
    expect(normalizePhoneToE164(formatPhoneInput('8015543307'))).toBe('+18015543307')
    expect(normalizePhoneToE164(formatPhoneInput('+18015543307'))).toBe('+18015543307')
    expect(normalizePhoneToE164(formatPhoneInput('18015543307'))).toBe('+18015543307')
    expect(normalizePhoneToE164(formatPhoneInput('+1 (801) 554-3307'))).toBe('+18015543307')
    expect(normalizePhoneToE164(formatPhoneInput('+47 912 34 567'))).toBe('+4791234567')
    expect(normalizePhoneToE164('(801) 554-3307')).toBe('+18015543307')
  })

  it('places the caret after the same digits the user was editing', () => {
    const typed = formatPhoneInputChange({
      previousValue: '801',
      nextValue: '8015',
      selectionStart: 4,
    })
    expect(typed).toEqual({ value: '(801) 5', selectionStart: 7 })

    const mid = formatPhoneInputChange({
      previousValue: '(801) 554-3307',
      nextValue: '(801) 554-337',
      selectionStart: 12,
    })
    expect(mid.value).toBe('(801) 554-337')
    expect(mid.selectionStart).toBe(12)
  })

  it('wires every phone field through PhoneInput and keeps write paths on E.164', () => {
    const phoneInputs = [
      'src/components/LoginForm.tsx',
      'src/components/ClientsManager.tsx',
      'src/components/AdminsManager.tsx',
      'src/components/ReferralRequestForm.tsx',
      'src/components/PhoneInput.tsx',
    ]
    for (const file of phoneInputs) {
      const source = readFileSync(path.join(ROOT, file), 'utf8')
      expect(source).toContain('PhoneInput')
      if (file !== 'src/components/PhoneInput.tsx') {
        expect(source).not.toMatch(/<input[^>]*type=["']tel["']/)
      }
    }

    const phoneInput = readFileSync(path.join(ROOT, 'src/components/PhoneInput.tsx'), 'utf8')
    expect(phoneInput).toContain('type="tel"')
    expect(phoneInput).toContain('inputMode="tel"')
    expect(phoneInput).toContain('(801) 555-0123')

    const writePaths = [
      'src/app/(frontend)/api/studio/clients/route.ts',
      'src/app/(frontend)/api/studio/clients/[id]/route.ts',
      'src/lib/otp.ts',
      'src/lib/login.ts',
      'src/lib/admins.ts',
      'src/lib/referrals.ts',
      'src/collections/Users.ts',
      'src/collections/Referrals.ts',
    ]
    for (const file of writePaths) {
      expect(readFileSync(path.join(ROOT, file), 'utf8')).toContain('normalizePhoneToE164')
    }
  })
})
