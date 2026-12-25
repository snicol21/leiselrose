export const VIEWER_DISMISS_SWIPE_PX = 70
export const VIEWER_DISMISS_DISTANCE_PX = 118
export const VIEWER_DISMISS_VELOCITY = 0.55
export const VIEWER_GESTURE_LOCK_PX = 10

export function isViewerDismissSwipe(dx: number, dy: number, threshold = VIEWER_DISMISS_SWIPE_PX) {
  return dy > threshold && dy > Math.abs(dx)
}

export function dismissVisuals(dy: number, viewportHeight = 800) {
  const offsetY = Math.max(0, dy)
  const fadeRange = Math.max(280, viewportHeight * 0.42)
  const backdropOpacity = 1 - Math.min(0.74, offsetY / fadeRange)
  const scale = 1 - Math.min(0.08, offsetY / 1400)
  return { offsetY, scale, backdropOpacity }
}

export function shouldDismissViewer(
  dy: number,
  velocityY: number,
  dx = 0,
  distance = VIEWER_DISMISS_DISTANCE_PX,
  velocity = VIEWER_DISMISS_VELOCITY,
) {
  if (dy <= 0) return false
  if (dy < Math.abs(dx) && dy < distance) return false
  return dy >= distance || (dy >= 48 && velocityY >= velocity)
}

export function pointInRect(
  x: number,
  y: number,
  rect: { left: number; right: number; top: number; bottom: number },
) {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
}

export function containedImageRect(img: {
  getBoundingClientRect: () => { left: number; top: number; width: number; height: number }
  naturalWidth: number
  naturalHeight: number
}) {
  const box = img.getBoundingClientRect()
  const naturalW = img.naturalWidth || box.width
  const naturalH = img.naturalHeight || box.height
  if (!naturalW || !naturalH || !box.width || !box.height) {
    return { left: box.left, right: box.left + box.width, top: box.top, bottom: box.top + box.height }
  }
  const scale = Math.min(box.width / naturalW, box.height / naturalH)
  const width = naturalW * scale
  const height = naturalH * scale
  const left = box.left + (box.width - width) / 2
  const top = box.top + (box.height - height) / 2
  return { left, right: left + width, top, bottom: top + height }
}
