export const SCROLL_ROOT_SELECTOR = '[data-scroll-root]'

export function getScrollTop(): number {
  if (typeof window === 'undefined') return 0
  return window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0
}

export function scrollActiveRootTo(top: number, behavior: ScrollBehavior = 'auto') {
  if (typeof window === 'undefined') return
  try {
    window.scrollTo({ top, left: 0, behavior })
  } catch {
    window.scrollTo(0, top)
  }
}

export function subscribeActiveScroll(onScroll: () => void): () => void {
  window.addEventListener('scroll', onScroll, { passive: true })
  return () => {
    window.removeEventListener('scroll', onScroll)
  }
}
