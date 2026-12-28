import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  freezeSafeAreaInsetBottom,
  publishSafeAreaInsetBottom,
} from '../../src/lib/safe-area-insets'
import { lockOverlayScroll } from '../../src/lib/overlay-scroll-lock'

const ROOT = path.resolve(__dirname, '../..')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')

describe('safe area inset freeze', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('pins Studio bottom chrome to the frozen safe-area token', () => {
    expect(GLOBALS).toContain('--safe-area-bottom: env(safe-area-inset-bottom, 0px)')
    expect(GLOBALS).toContain('padding: 8px 6px max(10px, var(--safe-area-bottom));')
    expect(GLOBALS).toContain('--studio-tabbar-height: calc(53px + max(10px, var(--safe-area-bottom)));')
    expect(GLOBALS).toContain('bottom: calc(53px + max(10px, var(--safe-area-bottom)));')
    expect(LAYOUT).toContain('<SafeAreaInsets />')
    expect(GLOBALS).not.toContain('\u2014')
  })

  it('keeps the published bottom inset while an overlay lock is active', () => {
    const classes = new Set<string>()
    const props = new Map<string, string>([['--safe-area-bottom', '34px']])
    const html = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
        contains: (name: string) => classes.has(name),
      },
      style: {
        overflow: '',
        setProperty: (name: string, value: string) => props.set(name, value),
        getPropertyValue: (name: string) => props.get(name) ?? '',
      },
      scrollTop: 0,
    }
    const body = {
      style: {
        overflow: '',
        position: '',
        top: '',
        left: '',
        right: '',
        width: '',
      },
      appendChild: vi.fn(),
    }
    vi.stubGlobal('window', { scrollY: 0, scrollTo: vi.fn() })
    vi.stubGlobal('getComputedStyle', (node: { style?: { getPropertyValue?: (name: string) => string } }) => ({
      paddingBottom: '0px',
      getPropertyValue: (name: string) => node?.style?.getPropertyValue?.(name) ?? props.get(name) ?? '',
    }))
    vi.stubGlobal('document', {
      documentElement: html,
      body,
      createElement: () => ({
        setAttribute: vi.fn(),
        style: { cssText: '' },
        remove: vi.fn(),
      }),
    })

    freezeSafeAreaInsetBottom()
    expect(props.get('--safe-area-bottom')).toBe('34px')

    const unlock = lockOverlayScroll()
    expect(classes.has('is-overlay-open')).toBe(true)
    publishSafeAreaInsetBottom(0)
    expect(props.get('--safe-area-bottom')).toBe('34px')
    unlock()
    expect(classes.has('is-overlay-open')).toBe(false)
  })
})
