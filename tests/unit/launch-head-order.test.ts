import { describe, expect, it } from 'vitest'
import { promoteLaunchHead } from '../../src/lib/launch-head-order'

describe('launch head order', () => {
  it('moves color-scheme and the critical style ahead of the first link', () => {
    const html =
      '<html><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/><link rel="preload" href="/font.woff2"/><link rel="stylesheet" href="/app.css" data-precedence="next"/><meta name="color-scheme" content="dark"/><style id="lr-critical-launch">html{background:#0B0A0C}</style><script id="lr-app-launch">void 0</script></head></html>'
    const next = promoteLaunchHead(html)
    expect(next.indexOf('name="color-scheme"')).toBeLessThan(next.indexOf('<link'))
    expect(next.indexOf('name="viewport"')).toBeLessThan(next.indexOf('lr-app-launch'))
    expect(next.indexOf('lr-critical-launch')).toBeLessThan(next.indexOf('<link'))
    expect(next.indexOf('lr-app-launch')).toBeLessThan(next.indexOf('stylesheet'))
    expect(next.indexOf('name="color-scheme"')).toBeLessThan(next.indexOf('lr-critical-launch'))
    expect(next.indexOf('lr-critical-launch')).toBeLessThan(next.indexOf('lr-app-launch'))
    expect(next.split('name="viewport"')).toHaveLength(2)
    expect(next.split('lr-critical-launch')).toHaveLength(2)
    expect(next.split('name="color-scheme"')).toHaveLength(2)
    expect(next).not.toContain('media="print"')
    expect(next).toContain('rel="stylesheet"')
  })
})
