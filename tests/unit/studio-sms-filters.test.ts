import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StudioSmsFilters } from '../../src/components/StudioSmsFilters'
import {
  STUDIO_SMS_KIND_FILTERS,
  studioSmsActiveKindFilter,
  studioSmsHasActiveFilters,
  studioSmsKindFilterHref,
  studioSmsKindFilterLabel,
  studioSmsPanelFilterCount,
} from '../../src/lib/studio-sms-log'

const PAGE = readFileSync(
  path.join(path.resolve(__dirname, '../..'), 'src/app/(frontend)/studio/sms/page.tsx'),
  'utf8',
)

function renderFilters(kind: 'invite' | 'login' | 'reminder' | 'receipt' | 'referral' | null, extras?: {
  status?: 'sent' | 'dry_run' | 'failed' | 'skipped_opt_out' | null
  q?: string
}) {
  return renderToStaticMarkup(
    createElement(StudioSmsFilters, {
      query: {
        kind,
        status: extras?.status ?? null,
        q: extras?.q ?? '',
      },
    }),
  )
}

describe('studio SMS type filter chips', () => {
  it('lists All plus every SMS kind with human-friendly labels', () => {
    expect(STUDIO_SMS_KIND_FILTERS).toEqual([
      'all',
      'invite',
      'login',
      'reminder',
      'receipt',
      'referral',
    ])
    expect(STUDIO_SMS_KIND_FILTERS.map(studioSmsKindFilterLabel)).toEqual([
      'All',
      'Invites',
      'Login codes',
      'Reminders',
      'Receipts',
      'Referrals',
    ])
    expect(studioSmsActiveKindFilter(null)).toBe('all')
    expect(studioSmsActiveKindFilter('login')).toBe('login')
    expect(studioSmsHasActiveFilters({ kind: null, status: null, q: '' })).toBe(false)
    expect(studioSmsHasActiveFilters({ kind: 'receipt', status: null, q: '' })).toBe(true)
    expect(studioSmsPanelFilterCount({ kind: null, status: null })).toBe(0)
    expect(studioSmsPanelFilterCount({ kind: 'invite', status: null })).toBe(1)
    expect(studioSmsPanelFilterCount({ kind: 'invite', status: 'failed' })).toBe(2)
  })

  it('builds kind filter links that reset to page 1 and keep other query params', () => {
    expect(studioSmsKindFilterHref('all')).toBe('/studio/sms')
    expect(studioSmsKindFilterHref('invite')).toBe('/studio/sms?kind=invite')
    expect(studioSmsKindFilterHref('login')).toBe('/studio/sms?kind=login')
    expect(studioSmsKindFilterHref('reminder', { status: 'failed', q: 'Avery' })).toBe(
      '/studio/sms?kind=reminder&status=failed&q=Avery',
    )
    expect(studioSmsKindFilterHref('all', { status: 'failed', q: 'Avery' })).toBe(
      '/studio/sms?status=failed&q=Avery',
    )
  })

  it('renders Activity-style chips with tab semantics and the active kind selected', () => {
    const all = renderFilters(null)
    expect(all).toContain('role="tablist"')
    expect(all).toContain('aria-label="SMS type filters"')
    expect(all).toContain('class="activity-filters"')
    expect(all).toContain('>All</a>')
    expect(all).toContain('>Invites</a>')
    expect(all).toContain('>Login codes</a>')
    expect(all).toContain('>Reminders</a>')
    expect(all).toContain('>Receipts</a>')
    expect(all).toContain('>Referrals</a>')
    expect(all).toContain('class="chip is-active"')
    expect(all).toContain('href="/studio/sms"')
    expect(all).toContain('href="/studio/sms?kind=invite"')
    expect(all).toContain('aria-selected="true"')
    expect(all.match(/role="tab"/g)?.length).toBe(6)
    expect(all.match(/aria-selected="true"/g)?.length).toBe(1)
    expect(all.match(/aria-selected="false"/g)?.length).toBe(5)

    const reminders = renderFilters('reminder')
    expect(reminders).toContain('href="/studio/sms?kind=reminder"')
    expect(reminders).toContain(
      'class="chip is-active" role="tab" aria-selected="true" href="/studio/sms?kind=reminder"',
    )
    expect(reminders).toContain('>Reminders</a>')
    expect(reminders).not.toContain(
      'class="chip is-active" role="tab" aria-selected="true" href="/studio/sms"',
    )

    const preserved = renderFilters('receipt', { status: 'failed', q: 'code' })
    expect(preserved).toContain('href="/studio/sms?kind=receipt&amp;status=failed&amp;q=code"')
    expect(preserved).toContain('href="/studio/sms?status=failed&amp;q=code"')
  })

  it('keeps the chip row on the SMS page above the log, count, and empty state', () => {
    expect(PAGE).toContain('<StudioSmsToolbar query={feed.query}>')
    expect(PAGE).toContain('<StudioSmsFilters query={feed.query} />')
    expect(PAGE).toContain('studioSmsShowingLabel(feed)')
    expect(PAGE).toContain('studioSmsHasActiveFilters(feed.query)')
    expect(PAGE).toContain('No matching texts')
    expect(PAGE).toContain('href="/studio/sms"')
    expect(PAGE.indexOf('<StudioSmsFilters')).toBeLessThan(PAGE.indexOf('sms-cards'))
    expect(PAGE.indexOf('sms-cards')).toBeLessThan(PAGE.indexOf('studioSmsShowingLabel(feed)'))
    expect(PAGE.indexOf('sms-cards')).toBeLessThan(PAGE.indexOf('<StudioSmsPager'))
    expect(PAGE.indexOf('<StudioSmsFilters')).toBeLessThan(PAGE.indexOf('No matching texts'))
  })

  it('puts the filters expander on the SMS search row and keeps chips in the collapsed panel', () => {
    const toolbar = readFileSync(
      path.join(path.resolve(__dirname, '../..'), 'src/components/StudioSmsToolbar.tsx'),
      'utf8',
    )
    const skeleton = readFileSync(
      path.join(path.resolve(__dirname, '../..'), 'src/components/RouteSkeletons.tsx'),
      'utf8',
    )
    expect(toolbar).toContain('studio-sms-toolbar')
    expect(toolbar).toContain('FiltersToggle')
    expect(toolbar).toContain('FiltersPanel')
    expect(toolbar).toContain('useState(false)')
    expect(toolbar).toContain('is-filters-settled')
    expect(toolbar).toContain('sms-filter-panel')
    expect(skeleton).toContain('studio-sms-toolbar')
    expect(skeleton).toContain('lookbook-filters-toggle skeleton-btn-mirror')
    expect(skeleton).not.toContain('Login codes')
  })
})
