import { isStudioAppShellActive } from '@/lib/studio-app-shell'

export const SCROLL_ROOT_SELECTOR = '[data-scroll-root]'

export function getStudioScrollRoot(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  if (!isStudioAppShellActive()) return null
  const node = document.querySelector(SCROLL_ROOT_SELECTOR)
  if (!node || typeof node !== 'object' || !('scrollTop' in node)) return null
  return node as HTMLElement
}

export function getScrollTop(): number {
  if (typeof window === 'undefined') return 0
  const root = getStudioScrollRoot()
  if (root) return root.scrollTop || 0
  return window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0
}

export function getScrollHeight(): number {
  if (typeof document === 'undefined') return 0
  const root = getStudioScrollRoot()
  if (root) return root.scrollHeight || 0
  return Math.max(document.documentElement?.scrollHeight || 0, document.body?.scrollHeight || 0)
}

export function getScrollClientHeight(): number {
  if (typeof window === 'undefined') return 0
  const root = getStudioScrollRoot()
  if (root) return root.clientHeight || 0
  return window.innerHeight || document.documentElement?.clientHeight || 0
}

export function scrollActiveRootTo(top: number, behavior: ScrollBehavior = 'auto') {
  if (typeof window === 'undefined') return
  const root = getStudioScrollRoot()
  if (root) {
    try {
      root.scrollTo({ top, left: 0, behavior })
    } catch {
      root.scrollTop = top
      root.scrollLeft = 0
    }
    return
  }
  try {
    window.scrollTo({ top, left: 0, behavior })
  } catch {
    window.scrollTo(0, top)
  }
}

export function subscribeActiveScroll(onScroll: () => void): () => void {
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('scroll', onScroll, { passive: true, capture: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
    document.removeEventListener('scroll', onScroll, true)
  }
}
