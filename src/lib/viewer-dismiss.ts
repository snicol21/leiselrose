export const VIEWER_DISMISS_SWIPE_PX = 70

export function isViewerDismissSwipe(dx: number, dy: number, threshold = VIEWER_DISMISS_SWIPE_PX) {
  return dy > threshold && dy > Math.abs(dx)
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
