import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  criticalChromeCssViolations,
  extractCriticalLaunchCss,
} from '../../scripts/critical-chrome-css.mjs'

const ROOT = path.resolve(__dirname, '../..')

describe('critical chrome CSS', () => {
  it('does not set display or visibility on chrome outside the launch state', () => {
    const source = readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
    const css = extractCriticalLaunchCss(source)
    expect(css).toBeTruthy()
    expect(criticalChromeCssViolations(css ?? '')).toEqual([])
  })

  it('allows launch-state hiding of floating back', () => {
    const css =
      'html[data-app-launch="1"] .floating-back,html[data-pwa-standalone="true"]:not([data-app-launch-skip]):not([data-app-launch="fade"]):not([data-app-launch="done"]) .floating-back{display:none}'
    expect(criticalChromeCssViolations(css)).toEqual([])
  })

  it('fails when critical CSS hides chrome outside launch', () => {
    expect(criticalChromeCssViolations('.floating-back{display:none}')).toHaveLength(1)
    expect(criticalChromeCssViolations('.back-to-top{visibility:hidden}')).toHaveLength(1)
    expect(criticalChromeCssViolations('.studio-nav{display:none}')).toHaveLength(1)
    expect(criticalChromeCssViolations('.skip-link{display:inline-flex}')).toHaveLength(1)
  })

  it('does not treat studio-nav-link as studio-nav', () => {
    expect(criticalChromeCssViolations('.studio-nav-link{display:flex}')).toEqual([])
  })
})
