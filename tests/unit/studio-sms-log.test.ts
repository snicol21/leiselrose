import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StudioSmsPager } from '../../src/components/StudioSmsPager'
import {
  clampStudioSmsPage,
  extrasFromSearchParams,
  needsCanonicalStudioSmsPage,
  paginateStudioSmsLog,
  parseStudioSmsLogQuery,
  studioSmsFilterHref,
  studioSmsLogHref,
  studioSmsPageLabel,
  studioSmsPageMeta,
  studioSmsShowingLabel,
  studioSmsTotalPages,
} from '../../src/lib/studio-sms-log'

const SAMPLE = Array.from({ length: 47 }, (_, index) => `sms-${index + 1}`)

describe('studio SMS activity log pagination', () => {
  it('parses page and limit with safe defaults and bounds', () => {
    expect(parseStudioSmsLogQuery({})).toEqual({
      page: 1,
      limit: 20,
      kind: null,
      status: null,
      q: '',
      id: null,
    })
    expect(parseStudioSmsLogQuery({ page: '2', limit: '15' })).toMatchObject({
      page: 2,
      limit: 15,
    })
    expect(parseStudioSmsLogQuery({ page: '0', limit: '999', kind: 'nope', status: 'bad' })).toEqual({
      page: 1,
      limit: 50,
      kind: null,
      status: null,
      q: '',
      id: null,
    })
    expect(parseStudioSmsLogQuery({ page: ['3'], kind: 'reminder', status: 'failed', q: '  Avery  ' })).toEqual({
      page: 3,
      limit: 20,
      kind: 'reminder',
      status: 'failed',
      q: 'Avery',
      id: null,
    })
    expect(parseStudioSmsLogQuery({ id: '18', kind: 'reminder' })).toMatchObject({
      id: 18,
      kind: 'reminder',
    })
  })

  it('computes total pages, clamps out of range pages, and slices newest-first windows', () => {
    expect(studioSmsTotalPages(0, 20)).toBe(1)
    expect(studioSmsTotalPages(20, 20)).toBe(1)
    expect(studioSmsTotalPages(21, 20)).toBe(2)
    expect(studioSmsTotalPages(47, 20)).toBe(3)
    expect(clampStudioSmsPage(0, 47, 20)).toBe(1)
    expect(clampStudioSmsPage(9, 47, 20)).toBe(3)
    expect(clampStudioSmsPage(2, 0, 20)).toBe(1)

    const first = paginateStudioSmsLog(SAMPLE, { page: 1, limit: 20 })
    expect(first.items).toEqual(SAMPLE.slice(0, 20))
    expect(first.total).toBe(47)
    expect(first.page).toBe(1)
    expect(first.totalPages).toBe(3)
    expect(first.from).toBe(1)
    expect(first.to).toBe(20)
    expect(first.hasPrev).toBe(false)
    expect(first.hasNext).toBe(true)

    const last = paginateStudioSmsLog(SAMPLE, { page: 3, limit: 20 })
    expect(last.items).toEqual(SAMPLE.slice(40))
    expect(last.from).toBe(41)
    expect(last.to).toBe(47)
    expect(last.hasPrev).toBe(true)
    expect(last.hasNext).toBe(false)

    const overflow = paginateStudioSmsLog(SAMPLE, { page: 99, limit: 20 })
    expect(overflow.page).toBe(3)
    expect(overflow.items).toEqual(SAMPLE.slice(40))
  })

  it('builds showing labels and preserves filters across page changes', () => {
    const meta = studioSmsPageMeta({ total: 47, page: 2, limit: 20, itemCount: 20 })
    expect(studioSmsShowingLabel(meta)).toBe('Showing 21-40 of 47')
    expect(studioSmsPageLabel(meta)).toBe('Page 2 of 3')
    expect(studioSmsShowingLabel(studioSmsPageMeta({ total: 0, page: 1, limit: 20 }))).toBe('No texts yet')

    expect(studioSmsLogHref(1)).toBe('/studio/sms')
    expect(studioSmsLogHref(2)).toBe('/studio/sms?page=2')
    expect(studioSmsLogHref(2, { kind: 'reminder', status: 'failed', q: 'Avery' })).toBe(
      '/studio/sms?kind=reminder&status=failed&q=Avery&page=2',
    )
    expect(studioSmsFilterHref({ kind: 'invite', status: null, q: 'code' })).toBe(
      '/studio/sms?kind=invite&q=code',
    )
    expect(extrasFromSearchParams({ page: '2', kind: 'receipt', q: '  hi ', empty: '' })).toEqual({
      kind: 'receipt',
      q: 'hi',
    })
  })

  it('canonicalizes invalid or out of range page params', () => {
    expect(needsCanonicalStudioSmsPage(undefined, 1)).toBe(false)
    expect(needsCanonicalStudioSmsPage('2', 2)).toBe(false)
    expect(needsCanonicalStudioSmsPage('0', 1)).toBe(true)
    expect(needsCanonicalStudioSmsPage('abc', 1)).toBe(true)
    expect(needsCanonicalStudioSmsPage('02', 2)).toBe(true)
    expect(needsCanonicalStudioSmsPage(['2'], 2)).toBe(true)
    expect(needsCanonicalStudioSmsPage('9', 3)).toBe(true)
    expect(needsCanonicalStudioSmsPage('1', 1)).toBe(true)
  })

  it('renders compact previous and next controls with disabled ends', () => {
    const first = renderToStaticMarkup(
      createElement(StudioSmsPager, {
        meta: studioSmsPageMeta({ total: 47, page: 1, limit: 20, itemCount: 20 }),
        extras: { kind: 'reminder' },
      }),
    )
    expect(first).toContain('Showing 1-20 of 47')
    expect(first).toContain('Page 1 of 3')
    expect(first).toContain('aria-disabled="true"')
    expect(first).toContain('href="/studio/sms?kind=reminder&amp;page=2"')
    expect(first).toContain('Previous')
    expect(first).toContain('Next')
    expect(first).not.toContain('href="/studio/sms?kind=reminder"')

    const last = renderToStaticMarkup(
      createElement(StudioSmsPager, {
        meta: studioSmsPageMeta({ total: 47, page: 3, limit: 20, itemCount: 7 }),
      }),
    )
    expect(last).toContain('Showing 41-47 of 47')
    expect(last).toContain('Page 3 of 3')
    expect(last).toContain('href="/studio/sms?page=2"')
    expect(last).toContain('aria-disabled="true"')

    const empty = renderToStaticMarkup(
      createElement(StudioSmsPager, {
        meta: studioSmsPageMeta({ total: 0, page: 1, limit: 20, itemCount: 0 }),
      }),
    )
    expect(empty).toBe('')
  })

  it('hides pager markup unless more than one page is needed', () => {
    const singlePage = studioSmsPageMeta({ total: 11, page: 1, limit: 20, itemCount: 11 })
    expect(singlePage.totalPages).toBe(1)
    expect(studioSmsShowingLabel(singlePage)).toBe('Showing 1-11 of 11')
    expect(studioSmsPageLabel(singlePage)).toBe('Page 1 of 1')

    const hidden = renderToStaticMarkup(
      createElement(StudioSmsPager, {
        meta: singlePage,
      }),
    )
    expect(hidden).toBe('')

    const fullPage = studioSmsPageMeta({ total: 20, page: 1, limit: 20, itemCount: 20 })
    expect(fullPage.totalPages).toBe(1)
    expect(
      renderToStaticMarkup(
        createElement(StudioSmsPager, {
          meta: fullPage,
        }),
      ),
    ).toBe('')

    const multiPage = renderToStaticMarkup(
      createElement(StudioSmsPager, {
        meta: studioSmsPageMeta({ total: 21, page: 1, limit: 20, itemCount: 20 }),
      }),
    )
    expect(multiPage).toContain('Showing 1-20 of 21')
    expect(multiPage).toContain('Page 1 of 2')
    expect(multiPage).toContain('Previous')
    expect(multiPage).toContain('Next')
    expect(multiPage).toContain('href="/studio/sms?page=2"')
  })
})
