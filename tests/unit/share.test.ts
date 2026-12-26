import { describe, expect, it } from 'vitest'
import { greetingFirstName } from '../../src/lib/names'
import { firstName, metadataBaseUrl, siteUrl } from '../../src/lib/site'
import { publicShareUrl, shareFileName, sharePathForSet } from '../../src/lib/share'

describe('share helpers', () => {
  it('builds public set paths without private fields', () => {
    expect(sharePathForSet({ id: 12, featuredInLookbook: true })).toBe('/sets/12')
    expect(sharePathForSet({ id: 12, receiptShareToken: 'abc' })).toBe('/sets/12?share=abc')
  })

  it('uses the public Leisel Rose origin outside localhost', () => {
    expect(publicShareUrl('/sets/12')).toBe('https://leiselrose.com/sets/12')
    expect(publicShareUrl('/sets/12', 'http://localhost:3000')).toBe('http://localhost:3000/sets/12')
  })

  it('makes download-safe card names', () => {
    expect(shareFileName('Peach Glass Almonds', 'story')).toBe('leisel-rose-peach-glass-almonds-story.png')
  })
})

describe('site helpers', () => {
  it('falls back to the production site URL', () => {
    expect(siteUrl()).toMatch(/^https?:\/\//)
    expect(metadataBaseUrl()).toBeInstanceOf(URL)
  })

  it('greets clients by first name', () => {
    expect(firstName('Avery Lane')).toBe('Avery')
    expect(firstName('')).toBe('friend')
    expect(greetingFirstName({ firstName: 'Elle Jae', lastName: 'Long', displayName: 'Elle Jae Long' })).toBe(
      'Elle Jae',
    )
  })
})
