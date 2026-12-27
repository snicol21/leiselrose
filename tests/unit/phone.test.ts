import { describe, expect, it } from 'vitest'
import {
  formatPhoneDisplay,
  isPlaceholderEmail,
  normalizePhoneToE164,
  placeholderEmailForPhone,
  visibleEmail,
} from '../../src/lib/phone'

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
