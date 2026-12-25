import { describe, expect, it } from 'vitest'
import {
  emailFromAddress,
  loginCodeEmailHtml,
  loginCodeEmailText,
  normalizeEmail,
} from '../../src/lib/email'

describe('email login helpers', () => {
  it('normalizes emails and builds a Gloss Noir code message', () => {
    expect(normalizeEmail('  Teen.Client@Example.COM ')).toBe('teen.client@example.com')
    expect(normalizeEmail('not-an-email')).toBeNull()
    expect(loginCodeEmailText('123456')).toContain('123456')
    expect(loginCodeEmailHtml('123456')).toContain('123456')
    expect(loginCodeEmailHtml('123456')).toContain('#0B0A0C')
    expect(emailFromAddress()).toContain('leiselrose.com')
  })
})
