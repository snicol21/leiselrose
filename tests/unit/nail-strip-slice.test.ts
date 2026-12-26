import { describe, expect, it } from 'vitest'
import { stripLayout } from '../../src/lib/nail-strip'
import { inferStripTileCount, nailSliceStyle, nailStripSlices, parseStripSlices } from '../../src/lib/nail-strip-slice'

describe('nail strip slicing', () => {
  it('reads tile count from generated strip dimensions instead of a raw aspect guess', () => {
    const five = stripLayout(5)
    expect(Math.round(five.width / five.height)).toBe(4)
    expect(inferStripTileCount(five.width, five.height)).toBe(5)
    expect(inferStripTileCount(five.width * 2, five.height * 2)).toBe(5)

    const three = stripLayout(3)
    expect(inferStripTileCount(three.width, three.height)).toBe(3)
    expect(inferStripTileCount(0, 0)).toBe(5)
  })

  it('slices each generated tile without including neighbor gaps', () => {
    const layout = stripLayout(5)
    const slices = nailStripSlices(layout.width, layout.height)
    expect(slices).toHaveLength(5)
    expect(slices[0]?.x).toBeCloseTo(layout.tiles[0]!.x / layout.width, 5)
    expect(slices[2]?.width).toBeCloseTo(layout.tileWidth / layout.width, 5)
    expect(slices[4]?.x + slices[4]!.width).toBeLessThan(1)
    expect(slices[1]!.x).toBeGreaterThan(slices[0]!.x + slices[0]!.width)
  })

  it('maps a slice onto a zoom frame that hides the rest of the strip', () => {
    const slice = nailStripSlices(stripLayout(5).width, stripLayout(5).height)[2]!
    const style = nailSliceStyle(slice)
    expect(style.width).toBe(`${100 / slice.width}%`)
    expect(style.left).toBe(`${(-slice.x / slice.width) * 100}%`)
  })

  it('reads stored slice bounds and ignores missing or broken values', () => {
    expect(parseStripSlices(null)).toBeNull()
    expect(parseStripSlices([])).toBeNull()
    expect(parseStripSlices([{ index: 0, x: 0.1, y: 0.2, width: 0.3, height: 0.4 }])).toEqual([
      { index: 0, x: 0.1, y: 0.2, width: 0.3, height: 0.4 },
    ])
    expect(parseStripSlices([{ index: 0, x: 'nope' }])).toBeNull()
  })
})
