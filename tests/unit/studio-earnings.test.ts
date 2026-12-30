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
    expect(EARNINGS).toContain('groupStudioEarningsByMonth')
    expect(BOARD).toContain('open={month.key === currentMonthKey}')
    expect(BOARD).toContain('href={`/studio/sets/${set.id}`}')
    expect(CSS).toContain('text-align: right')
    expect(CSS).toContain('align-items: flex-end')
    expect(CSS).toContain('grid-template-columns: minmax(0, 1fr) auto 1.25rem')
    expect(CSS).toContain('grid-template-columns: 2.4rem minmax(0, 1fr) auto 1.25rem')
    expect(NAV).not.toContain('/studio/earnings')
  })
})
