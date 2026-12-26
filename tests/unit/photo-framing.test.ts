import { describe, expect, it } from 'vitest'
import {
  framingIsDefault,
  normalizePhotoFraming,
  parsePhotoFraming,
  photoFramingStyle,
} from '../../src/lib/photo-framing'
import { moveItem } from '../../src/lib/reorder-list'

describe('photo framing helpers', () => {
  it('defaults unset framing to a centered 1x crop', () => {
    expect(normalizePhotoFraming(null)).toEqual({ focalX: 50, focalY: 50, focalZoom: 1 })
    expect(photoFramingStyle(undefined)).toEqual({
      objectFit: 'cover',
      objectPosition: '50% 50%',
    })
    expect(framingIsDefault({})).toBe(true)
  })

  it('applies saved focus and zoom to cropped frames', () => {
    expect(photoFramingStyle({ focalX: 22, focalY: 70, focalZoom: 1.4 })).toEqual({
      objectFit: 'cover',
      objectPosition: '22% 70%',
      transform: 'scale(1.4)',
      transformOrigin: '22% 70%',
    })
  })

  it('accepts a valid framing patch and rejects out of range values', () => {
    expect(parsePhotoFraming({ focalX: 18, focalY: 64, focalZoom: 1.2 }).data).toEqual({
      focalX: 18,
      focalY: 64,
      focalZoom: 1.2,
    })
    expect(parsePhotoFraming({}).error).toMatch(/framing/)
    expect(parsePhotoFraming({ focalX: 140, focalY: 50, focalZoom: 1 }).error).toMatch(/0 and 100/)
    expect(parsePhotoFraming({ focalX: 50, focalY: 50, focalZoom: 2.4 }).error).toMatch(/1.0x and 1.8x/)
  })
})

describe('photo list reordering', () => {
  it('moves a photo into the cover slot and keeps the rest in order', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'b', 'c'])
  })
})
