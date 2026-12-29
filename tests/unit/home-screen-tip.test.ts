import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  HOME_SCREEN_TIP_BODY,
  HOME_SCREEN_TIP_TITLE,
  shouldShowHomeScreenTip,
  type HomeScreenTipEnvironment,
} from '../../src/lib/home-screen-tip'

const ROOT = path.resolve(__dirname, '../..')

function env(overrides: Partial<HomeScreenTipEnvironment> = {}): HomeScreenTipEnvironment {
  return {
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
    maxTouchPoints: 5,
    standalone: false,
    displayModeStandalone: false,
    pwaStandaloneAttr: false,
    ...overrides,
  }
}

describe('home screen tip', () => {
  it('shows on iPhone and iPad Safari outside standalone mode', () => {
    expect(shouldShowHomeScreenTip(env())).toBe(true)
    expect(
      shouldShowHomeScreenTip(
        env({
          userAgent:
            'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
          platform: 'iPad',
        }),
      ),
    ).toBe(true)
    expect(
      shouldShowHomeScreenTip(
        env({
          userAgent:
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
          platform: 'MacIntel',
          maxTouchPoints: 5,
        }),
      ),
    ).toBe(true)
  })

  it('hides on desktop, Chrome iOS, and standalone PWA', () => {
    expect(
      shouldShowHomeScreenTip(
        env({
          userAgent:
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
          platform: 'MacIntel',
          maxTouchPoints: 0,
        }),
      ),
    ).toBe(false)
    expect(
      shouldShowHomeScreenTip(
        env({
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
        }),
      ),
    ).toBe(false)
    expect(shouldShowHomeScreenTip(env({ standalone: true }))).toBe(false)
    expect(shouldShowHomeScreenTip(env({ displayModeStandalone: true }))).toBe(false)
    expect(shouldShowHomeScreenTip(env({ pwaStandaloneAttr: true }))).toBe(false)
  })

  it('keeps the approved copy and mounts the tip from the shared layout', () => {
    expect(HOME_SCREEN_TIP_TITLE).toBe('Add Leisel Rose to your Home Screen')
    expect(HOME_SCREEN_TIP_BODY).toBe('Tap Share, then Add to Home Screen.')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    const tip = readFileSync(path.join(ROOT, 'src/components/HomeScreenTip.tsx'), 'utf8')
    expect(layout).toContain('<HomeScreenTipGate />')
    expect(tip).toContain('Got it')
    expect(tip).toContain('aria-label="Close"')
    expect(css).toContain('.home-screen-tip {')
    expect(css).toContain('html[data-pwa-standalone="true"] .home-screen-tip { display: none; }')
    expect(css).toContain('.site-shell:has(.studio-nav) .home-screen-tip {')
    expect(css).toContain('.studio-nav {\n  position: fixed;')
  })
})
