import { describe, expect, it } from 'vitest'
import {
  containedImageRect,
  dismissVisuals,
  isViewerDismissSwipe,
  pointInRect,
  shouldDismissViewer,
} from '../../src/lib/viewer-dismiss'

describe('viewer dismiss gestures', () => {
  it('closes on a downward swipe past 70px that is more vertical than horizontal', () => {
    expect(isViewerDismissSwipe(8, 71)).toBe(true)
    expect(isViewerDismissSwipe(-12, 96)).toBe(true)
  })

  it('ignores short, upward, and mostly horizontal swipes', () => {
    expect(isViewerDismissSwipe(0, 70)).toBe(false)
    expect(isViewerDismissSwipe(0, -90)).toBe(false)
    expect(isViewerDismissSwipe(80, 74)).toBe(false)
    expect(isViewerDismissSwipe(90, 40)).toBe(false)
  })

  it('dismisses after a long pull or a short fast flick', () => {
    expect(shouldDismissViewer(118, 0.1, 8)).toBe(true)
    expect(shouldDismissViewer(56, 0.7, 4)).toBe(true)
    expect(shouldDismissViewer(40, 0.9, 2)).toBe(false)
    expect(shouldDismissViewer(90, 0.1, 120)).toBe(false)
    expect(shouldDismissViewer(-20, 1, 0)).toBe(false)
  })

  it('moves the frame with the pull and fades the backdrop', () => {
    const start = dismissVisuals(0, 800)
    const pulled = dismissVisuals(160, 800)
    expect(start).toEqual({ offsetY: 0, scale: 1, backdropOpacity: 1 })
    expect(pulled.offsetY).toBe(160)
    expect(pulled.scale).toBeLessThan(1)
    expect(pulled.backdropOpacity).toBeLessThan(1)
  })

  it('detects whether a tap landed inside the photo or nail frame', () => {
    const frame = { left: 40, right: 200, top: 80, bottom: 320 }
    expect(pointInRect(120, 160, frame)).toBe(true)
    expect(pointInRect(20, 160, frame)).toBe(false)
    expect(pointInRect(120, 40, frame)).toBe(false)
  })

  it('maps object-fit contain letterboxing so taps beside the photo count as backdrop', () => {
    const rect = containedImageRect({
      naturalWidth: 100,
      naturalHeight: 200,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    })
    expect(rect).toEqual({ left: 50, right: 150, top: 0, bottom: 200 })
    expect(pointInRect(20, 100, rect)).toBe(false)
    expect(pointInRect(100, 100, rect)).toBe(true)
  })
})
