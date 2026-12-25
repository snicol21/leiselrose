export const SCROLL_ROOT_SELECTOR = '[data-scroll-root]'

export function isScrollableElement(node: Element | null | undefined): node is HTMLElement {
  if (!(node instanceof HTMLElement)) return false
  const overflowY = window.getComputedStyle(node).overflowY
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
}

export function getScrollRootElement(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const root = document.querySelector(SCROLL_ROOT_SELECTOR)
  return isScrollableElement(root) ? root : null
}

export function getScrollTop(): number {
  const root = getScrollRootElement()
  return root ? root.scrollTop : window.scrollY
}

export function scrollActiveRootTo(top: number, behavior: ScrollBehavior = 'auto') {
  const root = getScrollRootElement()
  if (root) {
    root.scrollTo({ top, behavior })
    return
  }
  window.scrollTo({ top, behavior })
}

export function subscribeActiveScroll(onScroll: () => void): () => void {
  const root = document.querySelector(SCROLL_ROOT_SELECTOR)
  window.addEventListener('scroll', onScroll, { passive: true })
  if (root instanceof HTMLElement) {
    root.addEventListener('scroll', onScroll, { passive: true })
  }
  return () => {
    window.removeEventListener('scroll', onScroll)
    if (root instanceof HTMLElement) {
      root.removeEventListener('scroll', onScroll)
    }
  }
}
