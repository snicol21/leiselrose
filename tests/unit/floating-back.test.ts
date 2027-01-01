import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  floatingBackFallbackHref,
  overlayBlocksFloatingBack,
  resolveFloatingBackAction,
  shouldShowFloatingBack,
  shouldUseInAppHistoryBack,
} from '../../src/lib/floating-back'

const ROOT = path.resolve(__dirname, '../..')
const FLOATING_BACK = readFileSync(path.join(ROOT, 'src/components/FloatingBack.tsx'), 'utf8')
const LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const STANDALONE_SCRIPT = readFileSync(path.join(ROOT, 'src/components/PwaStandaloneScript.tsx'), 'utf8')

describe('floating back visibility', () => {
  it('hides only on Home', () => {
    expect(shouldShowFloatingBack('/')).toBe(false)
    expect(shouldShowFloatingBack('/?ref=nav')).toBe(false)
  })

  it('shows on Studio, Studio tabs, and every other non-Home route', () => {
    expect(shouldShowFloatingBack('/studio')).toBe(true)
    expect(shouldShowFloatingBack('/studio/')).toBe(true)
    expect(shouldShowFloatingBack('/studio/activity')).toBe(true)
    expect(shouldShowFloatingBack('/studio/sets')).toBe(true)
    expect(shouldShowFloatingBack('/studio/clients')).toBe(true)
    expect(shouldShowFloatingBack('/studio/admins')).toBe(true)
    expect(shouldShowFloatingBack('/studio/appointments')).toBe(true)
    expect(shouldShowFloatingBack('/studio/sms')).toBe(true)
    expect(shouldShowFloatingBack('/lookbook')).toBe(true)
    expect(shouldShowFloatingBack('/lookbook/12')).toBe(true)
    expect(shouldShowFloatingBack('/my-nails')).toBe(true)
    expect(shouldShowFloatingBack('/legal')).toBe(true)
    expect(shouldShowFloatingBack('/privacy')).toBe(true)
    expect(shouldShowFloatingBack('/login')).toBe(true)
    expect(shouldShowFloatingBack('/sets/12')).toBe(true)
    expect(shouldShowFloatingBack('/studio/sets/9')).toBe(true)
    expect(shouldShowFloatingBack('/studio/clients/4')).toBe(true)
  })
})

describe('floating back history and fallback', () => {
  it('uses in-app history when a previous Leisel Rose path is known', () => {
    expect(
      shouldUseInAppHistoryBack({
        currentPath: '/lookbook/12',
        previousPath: '/lookbook',
        historyLength: 3,
      }),
    ).toBe(true)
    expect(
      resolveFloatingBackAction({
        pathname: '/lookbook/12',
        previousPath: '/lookbook',
        historyLength: 3,
      }),
    ).toEqual({ type: 'history' })
    expect(
      resolveFloatingBackAction({
        pathname: '/studio/sets',
        previousPath: '/studio',
        historyLength: 3,
      }),
    ).toEqual({ type: 'history' })
  })

  it('falls back to the logical parent when the page was opened directly', () => {
    expect(
      shouldUseInAppHistoryBack({
        currentPath: '/lookbook/12',
        previousPath: null,
        historyLength: 1,
      }),
    ).toBe(false)
    expect(floatingBackFallbackHref({ pathname: '/lookbook/12' })).toBe('/lookbook')
    expect(floatingBackFallbackHref({ pathname: '/lookbook' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/my-nails' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/legal' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/privacy' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/login' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/studio' })).toBe('/')
    expect(floatingBackFallbackHref({ pathname: '/studio/sets' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/clients' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/appointments' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/activity' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/admins' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/sms' })).toBe('/studio')
    expect(floatingBackFallbackHref({ pathname: '/studio/sets/9' })).toBe('/studio/sets')
    expect(floatingBackFallbackHref({ pathname: '/studio/clients/4' })).toBe('/studio/clients')
    expect(
      resolveFloatingBackAction({
        pathname: '/lookbook/12',
        previousPath: null,
        historyLength: 1,
        lookbookQuery: '?shape=Almond',
      }),
    ).toEqual({ type: 'fallback', href: '/lookbook?shape=Almond' })
  })

  it('does not treat a same-path previous entry as history back', () => {
    expect(
      shouldUseInAppHistoryBack({
        currentPath: '/legal',
        previousPath: '/legal',
        historyLength: 4,
      }),
    ).toBe(false)
  })
})

describe('floating back overlay and chrome wiring', () => {
  it('treats overlays, lightboxes, sheets, and sticky-save as blocking', () => {
    expect(overlayBlocksFloatingBack(null)).toBe(false)
    expect(
      overlayBlocksFloatingBack({
        querySelector: (selector: string) => (selector.includes('.photo-viewer') ? {} : null),
      } as unknown as ParentNode),
    ).toBe(true)
    expect(
      overlayBlocksFloatingBack({
        querySelector: (selector: string) => (selector.includes('.sticky-save') ? {} : null),
      } as unknown as ParentNode),
    ).toBe(true)
    expect(
      overlayBlocksFloatingBack({
        querySelector: () => null,
      } as unknown as ParentNode),
    ).toBe(false)
  })

  it('mounts an accessible mirrored control beside BackToTop', () => {
    expect(LAYOUT).toContain('<FloatingBack />')
    expect(LAYOUT).toContain('<BackToTop />')
    expect(LAYOUT).toContain('<BackBreadcrumbPathMemory />')
    expect(LAYOUT).not.toContain('BackBreadcrumbBar')
    expect(FLOATING_BACK).toContain('type="button"')
    expect(FLOATING_BACK).toContain('aria-label="Go back"')
    expect(FLOATING_BACK).toContain('router.back()')
    expect(FLOATING_BACK).toContain('router.push(action.href)')
    expect(FLOATING_BACK).toContain('createPortal')
    expect(FLOATING_BACK).toContain('document.body')
    expect(FLOATING_BACK).not.toContain('\u2014')
    expect(GLOBALS).toContain('.floating-back { left: max(var(--floating-chrome-edge-inset), var(--safe-area-left)); }')
    expect(GLOBALS).toContain('bottom: calc(var(--safe-area-bottom) + 0.75rem);')
    expect(GLOBALS).toContain('html.is-overlay-open .floating-back')
    expect(GLOBALS).toContain('.site-shell:has(.sticky-save) .floating-back')
  })

  it('shows the floating back button only in standalone PWA mode', () => {
    expect(LAYOUT).toContain('<PwaStandaloneScript />')
    expect(LAYOUT).toContain('<BackBreadcrumbPathMemory />')
    expect(STANDALONE_SCRIPT).toContain("navigator.standalone===true")
    expect(STANDALONE_SCRIPT).toContain("matchMedia('(display-mode: standalone)')")
    expect(STANDALONE_SCRIPT).toContain("setAttribute('data-pwa-standalone','true')")
    expect(STANDALONE_SCRIPT).not.toContain('\u2014')
    expect(GLOBALS).toContain('.floating-back { display: none; }')
    expect(GLOBALS).toContain('@media (display-mode: standalone) {\n  html .floating-back { display: inline-flex; }\n}')
    expect(GLOBALS).toContain('html[data-pwa-standalone="true"] .floating-back { display: inline-flex; }')
    const critical = readFileSync(path.join(ROOT, 'src/components/CriticalLaunchHead.tsx'), 'utf8')
    expect(critical).not.toContain('.back-to-top,.floating-back{opacity:0;pointer-events:none}')
    expect(critical).not.toContain('\n.floating-back{display:none}')
    expect(critical).toContain('html[data-app-launch="1"] .floating-back')
    expect(critical).toContain('html[data-pwa-standalone="true"]:not([data-app-launch-skip]):not([data-app-launch="fade"]):not([data-app-launch="done"]) .floating-back{display:none}')
    expect(GLOBALS).toContain(
      '.fixed-chrome-heal {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  visibility: hidden;\n  display: none;\n}',
    )
  })
})
