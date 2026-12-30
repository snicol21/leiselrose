import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SWASH_LEAF_PATHS, SWASH_PATH, sectionDividerVariantAt } from '../../src/lib/heading-divider'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('heading divider variants', () => {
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
    expect(heading).toContain('<RoseVineDivider variant="vine" />')
    expect(heading).toContain('{vine ? <RoseVineDivider /> : null}')
    expect(divider).toContain("variant = 'auto'")
    expect(divider).toContain('sectionDividerVariantForId')
    expect(draw).toContain('HEADING_DIVIDER_VIEWBOX')
    expect(draw).toContain('SwashStrokes')
    expect(draw).not.toContain('useSearchParams')
    expect(draw).not.toContain('RibbonStrokes')
    expect(draw).not.toContain('StitchStrokes')
    expect(heading).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/Skeleton.tsx')).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/RouteSkeletons.tsx')).toContain('<VinePlaceholder />')
  })

  it('draws the approved cursive swash with two leaves', () => {
    expect(SWASH_PATH.startsWith('M')).toBe(true)
    expect(SWASH_LEAF_PATHS).toHaveLength(2)
    expect(read('src/lib/heading-divider.ts')).not.toContain('RIBBON_')
    expect(read('src/lib/heading-divider.ts')).not.toContain('STITCH_')
    expect(read('src/lib/heading-divider.ts')).not.toContain('DEFAULT_ALT_DIVIDER')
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
