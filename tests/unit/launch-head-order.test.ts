import { describe, expect, it } from 'vitest'
import { promoteLaunchHead } from '../../src/lib/launch-head-order'

describe('launch head order', () => {
  it('moves color-scheme and the critical style ahead of the first link', () => {
    const html =
      '<html><head><meta charSet="utf-8"/><link rel="preload" href="/font.woff2"/><meta name="color-scheme" content="dark"/><style id="lr-critical-launch">html{background:#0B0A0C}</style></head></html>'
    const next = promoteLaunchHead(html)
    expect(next.indexOf('name="color-scheme"')).toBeLessThan(next.indexOf('<link'))
    expect(next.indexOf('lr-critical-launch')).toBeLessThan(next.indexOf('<link'))
    expect(next.indexOf('name="color-scheme"')).toBeLessThan(next.indexOf('lr-critical-launch'))
    expect(next.split('lr-critical-launch')).toHaveLength(2)
    expect(next.split('name="color-scheme"')).toHaveLength(2)
  })
})
