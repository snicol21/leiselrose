import { describe, expect, it } from 'vitest'
import { shareTokenFromSearchHeader } from '../../src/lib/share-search'

describe('share search header', () => {
  it('reads the share token from a forwarded query string', () => {
    expect(shareTokenFromSearchHeader('?share=abc123')).toBe('abc123')
    expect(shareTokenFromSearchHeader('share=abc123')).toBe('abc123')
    expect(shareTokenFromSearchHeader('')).toBeUndefined()
    expect(shareTokenFromSearchHeader(null)).toBeUndefined()
  })
})
