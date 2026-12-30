import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SWASH_LEAF_PATHS, SWASH_PATH, sectionDividerVariantAt } from '../../src/lib/heading-divider'

const ROOT = path.resolve(__dirname, '../..')
function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('heading divider variants', () => {
  it('alternates dividers vine, swash, vine, swash from DOM order', () => {
    expect(sectionDividerVariantAt(0)).toBe('vine')
    expect(sectionDividerVariantAt(1)).toBe('alt')
    expect(sectionDividerVariantAt(2)).toBe('vine')
    expect(sectionDividerVariantAt(3)).toBe('alt')
  })

  it('routes every heading divider through the shared auto counter, including page titles', () => {
    const heading = read('src/components/SectionHeading.tsx')
    const divider = read('src/components/RoseVineDivider.tsx')
    const draw = read('src/components/RoseDividerDraw.tsx')
    const favorites = read('src/components/FavoritedSetsStrip.tsx')
    expect(heading).toContain('{vine ? <RoseVineDivider /> : null}')
    expect(heading).not.toContain('variant="vine"')
    expect(divider).toContain("variant = 'auto'")
    expect(divider).toContain('sectionDividerVariantForId')
    expect(read('src/lib/heading-divider-slot.ts')).toContain('cache(')
    expect(read('src/components/RouteSkeletons.tsx')).toContain("from '@/components/VinePlaceholder'")
    expect(draw).toContain('SwashStrokes')
    expect(favorites).toContain('heading')
    expect(favorites).not.toContain('variant="vine"')
    expect(read('src/app/(frontend)/my-nails/page.tsx')).toContain('<SectionHeading title="Favorited sets" />')
    expect(read('src/app/(frontend)/about/page.tsx')).toContain('<RoseVineDivider />')
    expect(read('src/app/(frontend)/legal/page.tsx')).toContain('<RoseVineDivider />')
    expect(read('src/components/VinePlaceholder.tsx')).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/Skeleton.tsx')).toContain('rose-vine-divider rose-vine-placeholder')
    expect(read('src/components/RouteSkeletons.tsx')).toContain('<VinePlaceholder />')
  })

  it('draws the approved cursive swash with two leaves', () => {
    expect(SWASH_PATH.startsWith('M')).toBe(true)
    expect(SWASH_LEAF_PATHS).toHaveLength(2)
  })

  it('keeps divider copy free of em dashes', () => {
    for (const source of [
      read('src/lib/heading-divider.ts'),
      read('src/lib/heading-divider-slot.ts'),
      read('src/components/RoseVineDivider.tsx'),
      read('src/components/RoseDividerDraw.tsx'),
      read('src/components/SectionHeading.tsx'),
      read('src/components/FavoritedSetsStrip.tsx'),
    ]) {
      expect(source.includes('\u2014')).toBe(false)
    }
  })
})
