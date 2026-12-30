import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ALT_DIVIDER,
  HEADING_DIVIDER_QUERY,
  RIBBON_LEFT_LOOP_PATH,
  STITCH_BUD_PATH,
  STITCH_PATHS,
  SWASH_PATH,
  parseDividerCandidate,
  sectionDividerVariantAt,
} from '../../src/lib/heading-divider'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('heading divider variants', () => {
  it('defaults to the ribbon candidate and accepts preview query values', () => {
    expect(DEFAULT_ALT_DIVIDER).toBe(1)
    expect(HEADING_DIVIDER_QUERY).toBe('divider')
    expect(parseDividerCandidate(undefined)).toBe(1)
    expect(parseDividerCandidate('1')).toBe(1)
    expect(parseDividerCandidate('2')).toBe(2)
    expect(parseDividerCandidate('3')).toBe(3)
    expect(parseDividerCandidate('vine')).toBe(1)
  })

  it('alternates section dividers A, B, A, B from DOM order', () => {
    expect(sectionDividerVariantAt(0)).toBe('vine')
    expect(sectionDividerVariantAt(1)).toBe('alt')
    expect(sectionDividerVariantAt(2)).toBe('vine')
    expect(sectionDividerVariantAt(3)).toBe('alt')
  })

  it('keeps page titles on the vine and lets section headings alternate', () => {
    const heading = read('src/components/SectionHeading.tsx')
    const divider = read('src/components/RoseVineDivider.tsx')
    const draw = read('src/components/RoseDividerDraw.tsx')
    const placeholder = read('src/components/SectionHeading.tsx')
    expect(heading).toContain('<RoseVineDivider variant="vine" />')
    expect(heading).toContain('{vine ? <RoseVineDivider /> : null}')
    expect(divider).toContain("variant = 'auto'")
    expect(divider).toContain('sectionDividerVariantForId')
    expect(draw).toContain('HEADING_DIVIDER_VIEWBOX')
    expect(draw).toContain('useSearchParams')
    expect(draw).toContain('RibbonStrokes')
    expect(draw).toContain('StitchStrokes')
    expect(draw).toContain('SwashStrokes')
    expect(placeholder).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/Skeleton.tsx')).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/RouteSkeletons.tsx')).toContain('<VinePlaceholder />')
  })

  it('keeps the three candidate drawings distinct from the vine', () => {
    expect(RIBBON_LEFT_LOOP_PATH.startsWith('M')).toBe(true)
    expect(STITCH_PATHS.length).toBeGreaterThan(10)
    expect(STITCH_BUD_PATH.startsWith('M')).toBe(true)
    expect(SWASH_PATH.startsWith('M')).toBe(true)
    expect(read('src/lib/rose-draw.ts')).not.toContain(RIBBON_LEFT_LOOP_PATH)
  })

  it('keeps divider copy free of em dashes', () => {
    for (const source of [
      read('src/lib/heading-divider.ts'),
      read('src/lib/heading-divider-slot.ts'),
      read('src/components/RoseVineDivider.tsx'),
      read('src/components/RoseDividerDraw.tsx'),
      read('src/components/SectionHeading.tsx'),
    ]) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
