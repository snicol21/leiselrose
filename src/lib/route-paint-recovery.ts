import { scheduleScrollTileNudge, type ScrollTileNudgeHandle } from '@/lib/scroll-tile-nudge'

export function recoverStuckRoutePaint(scope: ParentNode | Document = document): void {
  const pending = scope.querySelectorAll('.is-route-pending')
  pending.forEach((node) => node.classList.remove('is-route-pending'))

  const enter = scope.querySelector('.page-enter')
  if (enter && typeof enter === 'object' && 'style' in enter) {
    const styled = enter as HTMLElement
    const opacity = typeof getComputedStyle === 'function' ? getComputedStyle(styled).opacity : '1'
    if (opacity === '0') {
      styled.style.opacity = '1'
      styled.style.animation = 'none'
    }
  }
}

export function startRoutePaintRecovery(
  scope: ParentNode | Document = document,
): { cancel: () => void } {
  if (typeof window === 'undefined') return { cancel() {} }

  recoverStuckRoutePaint(scope)
  const nudge: ScrollTileNudgeHandle = scheduleScrollTileNudge()
  let cancelled = false
  let frame = 0

  frame = window.requestAnimationFrame(() => {
    if (cancelled) return
    recoverStuckRoutePaint(scope)
  })

  return {
    cancel() {
      cancelled = true
      window.cancelAnimationFrame(frame)
      nudge.cancel()
    },
  }
}
