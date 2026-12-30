import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ROUTE_PROGRESS_SHOW_DELAY_MS,
  createRouteProgressShowDelay,
  routeKey,
  isSameDocumentHashChange,
  isSamePageHashLink,
  resolveClickedUrl,
  shouldFinishRouteProgress,
  shouldStartRouteProgress,
  type RouteClickIntent,
} from '../../src/lib/route-progress'

const ROOT = path.resolve(__dirname, '../..')
const ROUTE_PROGRESS_SOURCE = readFileSync(path.join(ROOT, 'src/components/RouteProgress.tsx'), 'utf8')

const origin = 'https://leiselrose.com'

function intent(overrides: Partial<RouteClickIntent> = {}): RouteClickIntent {
  return {
    href: '/lookbook',
    currentUrl: `${origin}/`,
    origin,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    target: null,
    download: false,
    ...overrides,
  }
}

describe('route progress trigger', () => {
  it('starts for internal links that change pathname or search', () => {
    expect(shouldStartRouteProgress(intent({ href: '/lookbook' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook/12' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/sets/12' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/my-nails' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/studio/sets' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/login' }))).toBe(true)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/lookbook?tag=holiday', currentUrl: `${origin}/lookbook` }),
      ),
    ).toBe(true)
  })

  it('ignores external, blank, download, hash, and modified clicks', () => {
    expect(shouldStartRouteProgress(intent({ href: 'https://snicol.com/' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook', target: '_blank' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook', download: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '#top' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/#lookbook' }))).toBe(false)
    expect(
      shouldStartRouteProgress(intent({ href: '#privacy', currentUrl: `${origin}/legal` })),
    ).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '#sms', currentUrl: `${origin}/legal` }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '#terms', currentUrl: `${origin}/legal` }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '#main', currentUrl: `${origin}/legal` }))).toBe(false)
    expect(
      shouldStartRouteProgress(intent({ href: '/legal#privacy', currentUrl: `${origin}/legal` })),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(intent({ href: '/legal#terms', currentUrl: `${origin}/legal#sms` })),
    ).toBe(false)
    expect(shouldStartRouteProgress(intent({ metaKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ ctrlKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ shiftKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ altKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ button: 1 }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ defaultPrevented: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: 'mailto:hello@leiselrose.com' }))).toBe(false)
  })

  it('does not start when the link matches the current pathname and search', () => {
    expect(
      shouldStartRouteProgress(intent({ href: '/lookbook', currentUrl: `${origin}/lookbook` })),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/lookbook?tag=holiday', currentUrl: `${origin}/lookbook?tag=holiday` }),
      ),
    ).toBe(false)
    expect(routeKey('/lookbook', 'tag=holiday')).toBe('/lookbook?tag=holiday')
    expect(routeKey('/lookbook', '?tag=holiday')).toBe('/lookbook?tag=holiday')
  })

  it('resolves hash-only hrefs against the current page, not the site origin', () => {
    expect(resolveClickedUrl('#privacy', `${origin}/legal`)?.href).toBe(`${origin}/legal#privacy`)
    expect(resolveClickedUrl('#terms', `${origin}/legal#sms`)?.pathname).toBe('/legal')
    expect(isSameDocumentHashChange(`${origin}/legal`, `${origin}/legal#terms`)).toBe(true)
    expect(isSameDocumentHashChange(`${origin}/legal#sms`, `${origin}/legal#privacy`)).toBe(true)
    expect(isSameDocumentHashChange(`${origin}/legal`, `${origin}/login`)).toBe(false)
    expect(isSameDocumentHashChange(`${origin}/lookbook`, `${origin}/lookbook?tag=holiday`)).toBe(false)
    expect(isSamePageHashLink('#privacy', `${origin}/legal`)).toBe(true)
    expect(isSamePageHashLink('#sms', `${origin}/legal`)).toBe(true)
    expect(isSamePageHashLink('#terms', `${origin}/legal`)).toBe(true)
    expect(isSamePageHashLink('/legal#privacy', `${origin}/legal`)).toBe(true)
    expect(isSamePageHashLink('/legal#sms', `${origin}/legal#terms`)).toBe(true)
    expect(isSamePageHashLink('/legal#terms', `${origin}/login`)).toBe(false)
    expect(isSamePageHashLink('/legal', `${origin}/legal`)).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/legal#privacy', currentUrl: `${origin}/legal` }))).toBe(
      false,
    )
  })
})

describe('route progress completion', () => {
  it('finishes once the committed route leaves the start key', () => {
    expect(shouldFinishRouteProgress('/', '/lookbook')).toBe(true)
    expect(shouldFinishRouteProgress('/lookbook', '/lookbook?tag=holiday')).toBe(true)
    expect(shouldFinishRouteProgress('/studio', '/studio/sets')).toBe(true)
  })

  it('stays loading while the committed route still matches the start key', () => {
    expect(shouldFinishRouteProgress('/lookbook', '/lookbook')).toBe(false)
    expect(shouldFinishRouteProgress(null, '/lookbook')).toBe(false)
  })
})

describe('route progress show delay', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('waits for the shared show delay before the bar can become visible', () => {
    expect(ROUTE_PROGRESS_SHOW_DELAY_MS).toBeGreaterThanOrEqual(250)
    expect(ROUTE_PROGRESS_SHOW_DELAY_MS).toBeLessThanOrEqual(400)
  })

  it('never becomes visible when navigation finishes before the show delay', () => {
    const onShow = vi.fn()
    const delay = createRouteProgressShowDelay()

    delay.start('/', onShow)
    vi.advanceTimersByTime(ROUTE_PROGRESS_SHOW_DELAY_MS - 1)

    expect(delay.isShown()).toBe(false)
    expect(onShow).not.toHaveBeenCalled()
    expect(delay.finish()).toBe(false)
    expect(delay.getStartKey()).toBe(null)

    vi.advanceTimersByTime(ROUTE_PROGRESS_SHOW_DELAY_MS)
    expect(onShow).not.toHaveBeenCalled()
    expect(delay.isShown()).toBe(false)
  })

  it('becomes visible after the show delay and finishes cleanly', () => {
    const onShow = vi.fn()
    const delay = createRouteProgressShowDelay()

    delay.start('/', onShow)
    vi.advanceTimersByTime(ROUTE_PROGRESS_SHOW_DELAY_MS)

    expect(onShow).toHaveBeenCalledTimes(1)
    expect(delay.isShown()).toBe(true)
    expect(delay.getStartKey()).toBe('/')
    expect(delay.finish()).toBe(true)
    expect(delay.getStartKey()).toBe(null)
    expect(delay.isShown()).toBe(false)
  })

  it('cleanup cancels the pending show timer', () => {
    const onShow = vi.fn()
    const delay = createRouteProgressShowDelay()

    delay.start('/', onShow)
    delay.cancel()

    expect(delay.getStartKey()).toBe(null)
    vi.advanceTimersByTime(ROUTE_PROGRESS_SHOW_DELAY_MS)
    expect(onShow).not.toHaveBeenCalled()
    expect(delay.isShown()).toBe(false)
  })

  it('keeps the bar idle in RouteProgress until the show delay elapses', () => {
    expect(ROUTE_PROGRESS_SOURCE).toContain('ROUTE_PROGRESS_SHOW_DELAY_MS')
    expect(ROUTE_PROGRESS_SOURCE).toContain('createRouteProgressShowDelay')
    expect(ROUTE_PROGRESS_SOURCE).toContain('showTimerRef')
    expect(ROUTE_PROGRESS_SOURCE).toContain("setState('idle')")
    expect(ROUTE_PROGRESS_SOURCE).toContain('setProgress(0)')
    expect(ROUTE_PROGRESS_SOURCE).toContain('if (!wasShown)')
    expect(ROUTE_PROGRESS_SOURCE).toContain('clearShowTimer()')
  })
})
