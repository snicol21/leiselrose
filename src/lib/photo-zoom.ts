export const MIN_ZOOM = 1
export const MAX_ZOOM = 4
export const DOUBLE_TAP_ZOOM = 2.5
export const DOUBLE_TAP_MS = 280

export function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}

export function pinchDistance(
  a: { clientX: number; clientY: number },
  b: { clientX: number; clientY: number },
): number {
  const dx = a.clientX - b.clientX
  const dy = a.clientY - b.clientY
  return Math.hypot(dx, dy)
}

export function nextDoubleTapZoom(current: number): number {
  return current > 1.05 ? MIN_ZOOM : DOUBLE_TAP_ZOOM
}

export function zoomAroundPoint(opts: {
  currentScale: number
  nextScale: number
  panX: number
  panY: number
  originX: number
  originY: number
}): { scale: number; panX: number; panY: number } {
  const scale = clampZoom(opts.nextScale)
  if (scale === MIN_ZOOM) return { scale, panX: 0, panY: 0 }
  const ratio = scale / opts.currentScale
  return {
    scale,
    panX: opts.originX - (opts.originX - opts.panX) * ratio,
    panY: opts.originY - (opts.originY - opts.panY) * ratio,
  }
}
