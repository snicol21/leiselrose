import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PublicLookbookSet } from '../../src/lib/privacy'
import { getMostLovedSets, sortMostLoved } from '../../src/lib/set-reactions'

const ROOT = path.resolve(__dirname, '../..')
const HOME_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/(home)/page.tsx'), 'utf8')

const searchState = { query: '' }

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/lookbook',
  useSearchParams: () => new URLSearchParams(searchState.query),
}))

const { LookbookBrowser } = await import('../../src/components/LookbookBrowser')

function makeSet(
  id: string,
  heartCount: number,
  completedAt: string,
): PublicLookbookSet {
  return {
    id,
    title: `Set ${id}`,
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['peachy'],
    vibeTags: [],
    tags: ['pastel'],
    completedAt,
    leiselsPick: false,
    photos: [{ url: `/media/set-${id}.jpg`, alt: `Set ${id}` }],
    heartCount,
  }
}

function renderBrowser(sets: PublicLookbookSet[], query = '') {
  searchState.query = query
  return renderToStaticMarkup(
    createElement(LookbookBrowser, { sets, colorTags: ['peachy'], loaded: true, initialQuery: searchState.query }),
  )
}

describe('homepage most loved sets', () => {
  it('keeps only sets with at least one favorite', () => {
    const sets = [
      makeSet('loved', 2, '2026-12-10T00:00:00.000Z'),
      makeSet('plain', 0, '2026-12-20T00:00:00.000Z'),
      makeSet('missing', 0, '2026-12-18T00:00:00.000Z'),
    ]
    const missing = sets[2]
    if (!missing) throw new Error('Expected a third set')
    delete missing.heartCount

    expect(getMostLovedSets(sets).map((set) => set.id)).toEqual(['loved'])
  })

  it('orders with sortMostLoved and caps the homepage strip at 8', () => {
    const sets = Array.from({ length: 10 }, (_, index) =>
      makeSet(String(index + 1), index + 1, `2026-12-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`),
    )
    sets.push(makeSet('tie-newer', 10, '2026-12-28T00:00:00.000Z'))
    sets.push(makeSet('zero', 0, '2026-12-29T00:00:00.000Z'))

    const selected = getMostLovedSets(sets)
    const expected = sortMostLoved(sets.filter((set) => (set.heartCount || 0) >= 1)).slice(0, 8)

    expect(selected).toHaveLength(8)
    expect(selected.map((set) => set.id)).toEqual(expected.map((set) => set.id))
    expect(selected[0]?.id).toBe('tie-newer')
    expect(selected.map((set) => set.id)).not.toContain('zero')
    expect(selected.map((set) => set.id)).not.toContain('1')
    expect(selected.map((set) => set.id)).not.toContain('2')
  })

  it('returns an empty list when no sets have favorites', () => {
    expect(
      getMostLovedSets([
        makeSet('a', 0, '2026-12-20T00:00:00.000Z'),
        makeSet('b', 0, '2026-12-18T00:00:00.000Z'),
      ]),
    ).toEqual([])
    expect(getMostLovedSets([])).toEqual([])
  })

  it('hides the homepage section when the loved list is empty and links See all to Most loved', () => {
    expect(HOME_PAGE).toContain('getMostLovedSets(lookbook)')
    expect(HOME_PAGE).toContain('mostLoved.length > 0')
    expect(HOME_PAGE).toContain('title="Most loved"')
    expect(HOME_PAGE).toContain('href="/lookbook?sort=loved"')
    expect(HOME_PAGE).toContain('See all <span aria-hidden="true">›</span>')
    expect(HOME_PAGE).toContain('href="/lookbook"')
    expect(HOME_PAGE.indexOf("Leisel&apos;s picks")).toBeLessThan(HOME_PAGE.indexOf('title="Most loved"'))
    expect(HOME_PAGE.indexOf('title="Most loved"')).toBeLessThan(HOME_PAGE.indexOf('Fresh from the studio'))
    expect(HOME_PAGE.includes('\u2014')).toBe(false)
  })
})

describe('LookbookBrowser most loved sort', () => {
  beforeEach(() => {
    searchState.query = ''
  })

  it('activates Most loved sort for ?sort=loved', () => {
    const sets = [
      makeSet('low', 1, '2026-12-22T00:00:00.000Z'),
      makeSet('high', 5, '2026-12-10T00:00:00.000Z'),
      makeSet('mid', 3, '2026-12-18T00:00:00.000Z'),
    ]
    const html = renderBrowser(sets, 'sort=loved')

    expect(html).toContain('aria-checked="true"')
    expect(html).toMatch(/aria-checked="true"[^>]*>\s*Most loved/)
    expect(html).toMatch(/aria-checked="false"[^>]*>\s*Newest/)
    expect(html.indexOf('Set high')).toBeLessThan(html.indexOf('Set mid'))
    expect(html.indexOf('Set mid')).toBeLessThan(html.indexOf('Set low'))
  })
})
