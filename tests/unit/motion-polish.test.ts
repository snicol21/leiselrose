import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { lookbookNeighborHrefs, orderedLookbookSets } from '../../src/lib/lookbook-neighbors'
import {
  isDoubleTap,
  isMainTabPath,
  lookbookSetPath,
  setSwipeAxis,
  setSwipeDirection,
  shouldIgnoreSetSwipeStart,
} from '../../src/lib/motion'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

function set(partial: Partial<PublicLookbookSet> & Pick<PublicLookbookSet, 'id' | 'title' | 'shape'>): PublicLookbookSet {
  return {
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: [],
    vibeTags: [],
    tags: [],
    completedAt: '2026-12-01T00:00:00.000Z',
    leiselsPick: false,
    photos: [{ url: '/media/a.jpg', alt: partial.title }],
    ...partial,
  }
}

describe('motion polish helpers', () => {
  it('keeps lookbook set hrefs on the current filter query', () => {
    expect(lookbookSetPath(12)).toBe('/lookbook/12')
    expect(lookbookSetPath(12, 'shape=Almond')).toBe('/lookbook/12?shape=Almond')
  })

  it('orders neighbors with the same lookbook filters and sort', () => {
    const sets = [
      set({ id: '1', title: 'Almond one', shape: 'Almond', heartCount: 1 }),
      set({ id: '2', title: 'Coffin one', shape: 'Coffin', heartCount: 9 }),
      set({ id: '3', title: 'Almond two', shape: 'Almond', heartCount: 4 }),
    ]
    expect(orderedLookbookSets(sets, { shape: 'Almond' }).map((item) => item.id)).toEqual(['1', '3'])
    expect(lookbookNeighborHrefs(sets, '1', { shape: 'Almond' })).toEqual({
      prevHref: null,
      nextHref: '/lookbook/3?shape=Almond',
      query: 'shape=Almond',
    })
    expect(lookbookNeighborHrefs(sets, '2', { sort: 'loved' }).nextHref).toBe('/lookbook/3?sort=loved')
  })

  it('locks swipe axis, ignores edges, and detects double taps', () => {
    expect(shouldIgnoreSetSwipeStart(10, 390)).toBe(true)
    expect(shouldIgnoreSetSwipeStart(200, 390)).toBe(false)
    expect(setSwipeAxis(4, 3)).toBe('pending')
    expect(setSwipeAxis(40, 8)).toBe('horizontal')
    expect(setSwipeAxis(8, 40)).toBe('vertical')
    expect(setSwipeDirection(-80)).toBe('next')
    expect(setSwipeDirection(80)).toBe('prev')
    expect(isDoubleTap({ t: 100, x: 10, y: 10 }, { t: 300, x: 12, y: 14 })).toBe(true)
    expect(isDoubleTap({ t: 100, x: 10, y: 10 }, { t: 500, x: 12, y: 14 })).toBe(false)
    expect(isMainTabPath('/lookbook')).toBe(true)
    expect(isMainTabPath('/lookbook/12')).toBe(false)
    expect(isMainTabPath('/studio/sets')).toBe(true)
  })

  it('wires shared covers, swipe, double tap, and reduced motion in source', () => {
    expect(read('src/components/SetCard.tsx')).toContain('<SetCoverMark')
    expect(read('src/components/SetCard.tsx')).toContain('<SetMediaTap')
    expect(read('src/app/(frontend)/lookbook/[id]/page.tsx')).toContain('<LookbookSetSwipe')
    expect(read('src/components/LookbookPhotos.tsx')).toContain('coverSetId')
    expect(read('src/components/HeartButton.tsx')).toContain('SET_FAVORITE_EVENT')
    expect(read('src/components/transitions.css')).toContain('prefers-reduced-motion: reduce')
    expect(read('src/components/transitions.css')).toContain('animation-duration: 0s !important')
    expect(read('src/components/transitions.css')).toContain('view-transition-name: site-header')
    expect(read('src/components/transitions.css')).toContain('mix-blend-mode: normal !important')
    expect(read('src/components/transitions.css')).toContain('view-transition-name: page-content')
    expect(read('src/components/transitions.css')).toContain('mix-blend-mode: normal')
    expect(read('src/components/transitions.css')).toContain('@keyframes tab-page-shift {\n  from {\n    opacity: 0.92;\n  }\n  to {\n    opacity: 1;\n  }\n}')
    expect(read('src/components/transitions.css')).not.toContain('translateX(8px)')
    expect(read('src/components/BackToTop.tsx')).toContain("viewTransitionName: 'scroll-top-fab'")
    expect(read('src/app/(frontend)/globals.css')).toContain('view-transition-name: scroll-top-fab')
    expect(read('src/components/SetMediaTap.tsx')).not.toContain('startViewTransition')
    expect(read('src/components/SetCoverMark.tsx')).toContain("viewTransitionName: 'none'")
    expect(read('src/app/(frontend)/layout.tsx')).not.toContain('SharedCoverHistory')
    expect(read('src/components/LookbookSetSwipe.tsx')).toContain('startViewTransition')
    expect(read('src/app/(frontend)/template.tsx')).toContain('TabPageTransition')
    expect(read('package.json')).toContain('verify:motion')
  })
})
