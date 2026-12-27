import { describe, expect, it } from 'vitest'
import {
  clampFocal,
  clampFocalZoom,
  focalFromPointerDrag,
  framingIsDefault,
  framePointForImage,
  imagePointAtFrame,
  normalizePhotoFraming,
  parsePhotoFraming,
  photoFramingStyle,
} from '../../src/lib/photo-framing'
import { moveItem, reorderVisualIndex, slotIndexAtPoint } from '../../src/lib/reorder-list'

describe('photo framing helpers', () => {
  it('defaults unset framing to a centered 1x crop', () => {
    expect(normalizePhotoFraming(null)).toEqual({ focalX: 50, focalY: 50, focalZoom: 1 })
    expect(photoFramingStyle(undefined)).toEqual({
      objectFit: 'cover',
      objectPosition: '50% 50%',
    })
    expect(framingIsDefault({})).toBe(true)
  })

  it('treats null, undefined, and blank focal values as the centered fallback', () => {
    expect(clampFocal(null, 50)).toBe(50)
    expect(clampFocal(undefined, 50)).toBe(50)
    expect(clampFocal('', 50)).toBe(50)
    expect(clampFocal('   ', 50)).toBe(50)
    expect(clampFocal(0, 50)).toBe(0)
    expect(clampFocalZoom(null, 1)).toBe(1)
    expect(clampFocalZoom(undefined, 1)).toBe(1)
    expect(clampFocalZoom('', 1)).toBe(1)
    expect(normalizePhotoFraming({ focalX: null, focalY: null, focalZoom: null })).toEqual({
      focalX: 50,
      focalY: 50,
      focalZoom: 1,
    })
    expect(photoFramingStyle({ focalX: null, focalY: null, focalZoom: null })).toEqual({
      objectFit: 'cover',
      objectPosition: '50% 50%',
    })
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

  it('moves the photo 1:1 with the pointer using cropped overflow', () => {
    const metrics = { frameWidth: 300, frameHeight: 400, imageWidth: 400, imageHeight: 400 }
    const start = { focalX: 50, focalY: 50, focalZoom: 1 }
    const grab = imagePointAtFrame({ x: 150, y: 200 }, start, metrics)
    const next = focalFromPointerDrag({
      startFocalX: 50,
      startFocalY: 50,
      zoom: 1,
      grabU: grab.x,
      grabV: grab.y,
      pointerX: 170,
      pointerY: 200,
      metrics,
    })
    expect(next.focalX).toBeCloseTo(30, 5)
    expect(next.focalY).toBeCloseTo(50, 5)
    const tracked = framePointForImage(grab, { ...start, focalX: next.focalX, focalY: next.focalY }, metrics)
    expect(tracked.x).toBeCloseTo(170, 5)
    expect(tracked.y).toBeCloseTo(200, 5)
  })

  it('keeps the grabbed point under the finger while zoomed', () => {
    const metrics = { frameWidth: 300, frameHeight: 400, imageWidth: 300, imageHeight: 400 }
    const start = { focalX: 50, focalY: 50, focalZoom: 1.8 }
    const grab = imagePointAtFrame({ x: 150, y: 200 }, start, metrics)
    const next = focalFromPointerDrag({
      startFocalX: 50,
      startFocalY: 50,
      zoom: 1.8,
      grabU: grab.x,
      grabV: grab.y,
      pointerX: 170,
      pointerY: 230,
      metrics,
    })
    const tracked = framePointForImage(grab, { focalX: next.focalX, focalY: next.focalY, focalZoom: 1.8 }, metrics)
    expect(tracked.x).toBeCloseTo(170, 5)
    expect(tracked.y).toBeCloseTo(230, 5)
  })
})

describe('photo list reordering', () => {
  it('moves a photo into the cover slot and keeps the rest in order', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'b', 'c'])
  })

  it('maps sibling slots while a tile is dragged across the grid', () => {
    expect(reorderVisualIndex(0, 0, 2)).toBe(2)
    expect(reorderVisualIndex(1, 0, 2)).toBe(0)
    expect(reorderVisualIndex(2, 0, 2)).toBe(1)
    expect(reorderVisualIndex(0, 2, 0)).toBe(1)
    expect(reorderVisualIndex(1, 2, 0)).toBe(2)
    expect(reorderVisualIndex(2, 2, 0)).toBe(0)
  })

  it('hits the slot under the pointer and falls back to the nearest slot', () => {
    const slots = [
      { left: 0, right: 100, top: 0, bottom: 120 },
      { left: 110, right: 210, top: 0, bottom: 120 },
    ]
    expect(slotIndexAtPoint(slots, 40, 40)).toBe(0)
    expect(slotIndexAtPoint(slots, 160, 40)).toBe(1)
    expect(slotIndexAtPoint(slots, 104, 40)).toBe(0)
  })
})
