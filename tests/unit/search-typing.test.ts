
import { act, createElement, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const navigation = {
  pathname: '/lookbook',
  params: new URLSearchParams(),
  replace: vi.fn<(href: string) => void>(),
}

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: navigation.replace }),
  usePathname: () => navigation.pathname,
  useSearchParams: () => navigation.params,
}))

vi.mock('../../src/components/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

import { LookbookBrowser } from '../../src/components/LookbookBrowser'
import { StudioSmsSearch } from '../../src/components/StudioSmsSearch'
import { URL_SEARCH_DEBOUNCE_MS } from '../../src/lib/url-search-input'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const sets: PublicLookbookSet[] = [
  {
    id: '1',
    title: 'Pink Chrome Almond',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['pink', 'chrome'],
    vibeTags: ['glossy'],
    tags: ['chrome'],
    completedAt: '2026-12-20T00:00:00.000Z',
    leiselsPick: true,
    photos: [{ url: '/demo.png', alt: 'Pink chrome set' }],
  },
]

function applyHref(href: string) {
  const queryIndex = href.indexOf('?')
  navigation.params = new URLSearchParams(queryIndex >= 0 ? href.slice(queryIndex + 1) : '')
}

async function typeQuery(input: HTMLInputElement, typed: string, rerender: () => Promise<void>) {
  const snapshots: string[] = []
  for (const char of typed) {
    await act(async () => {
      const next = `${input.value}${char}`
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, next)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    snapshots.push(input.value)
    await act(async () => {
      vi.advanceTimersByTime(URL_SEARCH_DEBOUNCE_MS)
    })
    await rerender()
    snapshots[snapshots.length - 1] = input.value
  }
  return snapshots
}

describe('search typing', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.useFakeTimers()
    navigation.pathname = '/lookbook'
    navigation.params = new URLSearchParams()
    navigation.replace.mockReset()
    navigation.replace.mockImplementation((href: string) => {
      applyHref(href)
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
    vi.useRealTimers()
  })

  it('keeps pink chrome intact while typing in lookbook search', async () => {
    function Harness() {
      const [, setTick] = useState(0)
      navigation.replace.mockImplementation((href: string) => {
        applyHref(href)
        setTick((value) => value + 1)
      })
      return createElement(LookbookBrowser, {
        sets,
        colorTags: ['pink', 'chrome'],
        loaded: true,
        initialQuery: navigation.params.toString(),
      })
    }

    await act(async () => {
      root.render(createElement(Harness))
    })

    const input = container.querySelector('#lookbook-search') as HTMLInputElement
    expect(input).toBeTruthy()

    const snapshots = await typeQuery(input, 'pink chrome', async () => {
      await act(async () => {
        root.render(createElement(Harness))
      })
    })

    expect(snapshots).toEqual([
      'p',
      'pi',
      'pin',
      'pink',
      'pink ',
      'pink c',
      'pink ch',
      'pink chr',
      'pink chro',
      'pink chrom',
      'pink chrome',
    ])
    expect(input.value).toBe('pink chrome')
    expect(navigation.params.get('q')).toBe('pink chrome')
  })

  it('keeps pink chrome intact while typing in Studio SMS search', async () => {
    navigation.pathname = '/studio/sms'

    function Harness() {
      const [, setTick] = useState(0)
      navigation.replace.mockImplementation((href: string) => {
        applyHref(href)
        setTick((value) => value + 1)
      })
      return createElement(StudioSmsSearch, {
        query: {
          kind: null,
          status: null,
          q: navigation.params.get('q') || '',
        },
      })
    }

    await act(async () => {
      root.render(createElement(Harness))
    })

    const input = container.querySelector('#sms-search') as HTMLInputElement
    expect(input).toBeTruthy()

    const snapshots = await typeQuery(input, 'pink chrome', async () => {
      await act(async () => {
        root.render(createElement(Harness))
      })
    })

    expect(snapshots).toEqual([
      'p',
      'pi',
      'pin',
      'pink',
      'pink ',
      'pink c',
      'pink ch',
      'pink chr',
      'pink chro',
      'pink chrom',
      'pink chrome',
    ])
    expect(input.value).toBe('pink chrome')
    expect(navigation.params.get('q')).toBe('pink chrome')
  })
})
