import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { StudioHeartSummary } from '../../src/components/StudioHeartSummary'
import { studioHeartedByLabel } from '../../src/lib/set-reactions'

const ROOT = path.resolve(__dirname, '../..')
const PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/sets/[id]/page.tsx'), 'utf8')
const SUMMARY = readFileSync(path.join(ROOT, 'src/components/StudioHeartSummary.tsx'), 'utf8')
const LOOKBOOK_DETAIL = readFileSync(path.join(ROOT, 'src/app/(frontend)/lookbook/[id]/page.tsx'), 'utf8')
const MY_NAILS_DETAIL = readFileSync(path.join(ROOT, 'src/app/(frontend)/sets/[id]/page.tsx'), 'utf8')

function renderSummary(summary: { count: number; clientNames: string[]; visitorCount: number }) {
  return renderToStaticMarkup(createElement(StudioHeartSummary, { summary }))
}

describe('Studio set heart summary', () => {
  it('hides the hearts section when a set has 0 hearts', () => {
    expect(studioHeartedByLabel([], 0, 0)).toBeNull()
    expect(renderSummary({ count: 0, clientNames: [], visitorCount: 0 })).toBe('')
    expect(SUMMARY).not.toContain('No hearts yet')
    expect(SUMMARY).not.toContain('studio-heart-summary')
  })

  it('renders a quiet muted line when a set has 1 or more hearts', () => {
    const one = renderSummary({ count: 1, clientNames: ['Sarah'], visitorCount: 0 })
    expect(one).toContain('Hearted by Sarah')
    expect(one).toContain('meta')
    expect(one).not.toContain('studio-heart-summary')
    expect(one).not.toContain('<h2')
    expect(one).not.toContain('kicker')
    expect(one).not.toContain('1 heart')

    const many = renderSummary({ count: 3, clientNames: [], visitorCount: 0 })
    expect(many).toContain('Hearted by 3 clients')
    expect(studioHeartedByLabel(['Sarah', 'Kiera'], 0, 2)).toBe('Hearted by Sarah and Kiera')
    expect(studioHeartedByLabel([], 1, 1)).toBe('Hearted by 1 visitor')
  })

  it('keeps the quiet line after the editor and leaves Lookbook heart buttons unchanged', () => {
    const formIndex = PAGE.indexOf('<EditSetForm')
    const summaryIndex = PAGE.indexOf('<StudioHeartSummary')
    expect(formIndex).toBeGreaterThan(-1)
    expect(summaryIndex).toBeGreaterThan(formIndex)
    expect(PAGE).not.toContain('studio-heart-summary')
    expect(LOOKBOOK_DETAIL).toContain('<HeartButton')
    expect(MY_NAILS_DETAIL).toContain('<HeartButton')
    expect(PAGE).not.toContain('\u2014')
    expect(SUMMARY).not.toContain('\u2014')
  })
})
