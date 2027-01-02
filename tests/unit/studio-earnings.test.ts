import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const HOME = read('src/app/(frontend)/studio/(index)/page.tsx')
const EARNINGS = read('src/app/(frontend)/studio/earnings/page.tsx')
const BOARD = read('src/components/StudioEarningsBoard.tsx')
const CSS = read('src/components/StudioEarnings.module.css')
const NAV = read('src/components/StudioNav.tsx')
const QUERY = read('src/lib/studio-earnings-query.ts')
const ROUTE = read('src/app/(frontend)/api/studio/earnings/route.ts')
const SKELETON = read('src/components/RouteSkeletons.tsx')

describe('studio earnings', () => {
  it('links the home money tiles and By month header to the earnings page', () => {
    expect(HOME).toContain('<h2>Earnings</h2>')
    expect(HOME).toContain('By month')
    expect(HOME).toContain('href="/studio/earnings"')
    expect(HOME).toContain('All-time received')
    expect(HOME).toContain('This month received')
    expect(HOME).toContain('All-time charged')
    expect(HOME).toContain('All-time tips')
    expect(HOME.match(/href="\/studio\/earnings"/g)?.length).toBe(5)
  })

  it('renders month totals and set amounts on one right edge', () => {
    expect(EARNINGS).toContain('Tap a set to open it.')
    expect(EARNINGS).toContain('getStudioEarningsPageData')
    expect(BOARD).toContain('aria-expanded={open}')
    expect(BOARD).toContain('href={`/studio/sets/${set.id}`}')
    expect(CSS).toContain('text-align: right')
    expect(CSS).toContain('align-items: flex-end')
    expect(CSS).toContain('grid-template-columns: minmax(0, 1fr) auto 1.25rem')
    expect(CSS).toContain('grid-template-columns: 2.4rem minmax(0, 1fr) auto 1.25rem')
    expect(CSS).toContain('grid-template-rows: 0fr')
    expect(CSS).toContain('grid-template-rows: 1fr')
    expect(CSS).toContain('250ms ease-out')
    expect(CSS).toContain('prefers-reduced-motion: reduce')
    expect(CSS).toContain('-webkit-tap-highlight-color: transparent')
    expect(CSS).not.toContain('.row:active')
    expect(HOME).toContain('earningsStyles.monthLink')
    expect(NAV).not.toContain('/studio/earnings')
  })

  it('loads older months on demand and keeps all-time tiles independent', () => {
    expect(BOARD).toContain('Show older months')
    expect(BOARD).toContain('data-earnings-bar')
    expect(BOARD).toContain('Received by month')
    expect(CSS).toContain('tabular-nums')
    expect(CSS).toContain('scaleY')
    expect(BOARD).toContain('/api/studio/earnings?offset=')
    expect(QUERY).toContain('getStudioEarningsPageData')
    expect(QUERY).toContain('STUDIO_EARNINGS_MONTH_PAGE_SIZE')
    expect(QUERY).toContain('depth: 0')
    expect(ROUTE).toContain('requireStaffRequest')
    expect(ROUTE).toContain('studioPrivateJson')
  })

  it('mirrors the loaded earnings layout in the route skeleton', () => {
    const start = SKELETON.indexOf('function EarningsMonthSkeleton')
    const next = SKELETON.indexOf('export function StudioSmsTestPageSkeleton')
    const block = SKELETON.slice(start, next)
    expect(EARNINGS).toContain('panel stat')
    expect(SKELETON).toContain('All-time received')
    expect(SKELETON).toContain('This month received')
    expect(SKELETON).toContain('All-time charged')
    expect(SKELETON).toContain('All-time tips')
    expect(block).toContain('earningsStyles.tileGrid')
    expect(block).toContain('earningsStyles.months')
    expect(block).toContain('EarningsMonthSkeleton')
    expect(block).not.toContain('skeleton-btn-block')
    expect(block).not.toContain('StudioSetListSkeleton')
    expect(block).not.toContain('StatGridSkeleton')
  })
})
