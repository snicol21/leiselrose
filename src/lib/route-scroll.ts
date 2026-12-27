import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'

export type RouteScrollIntent = {
  previousPathname: string | null
  nextPathname: string
  hash?: string | null
}

type ScrollToFn = {
  (options?: ScrollToOptions): void
  (x: number, y: number): void
}

type ScrollNode = {
  scrollTo?: ScrollToFn
  scrollTop: number
  scrollLeft: number
}

const INSTANT_TOP: ScrollToOptions = { top: 0, left: 0, behavior: 'instant' }

export function normalizeRouteHash(hash?: string | null): string {
  const value = (hash || '').trim()
  if (!value || value === '#') return ''
  return value.startsWith('#') ? value.slice(1) : value
}

export function shouldResetScrollOnRouteChange({
  previousPathname,
  nextPathname,
  hash,
}: RouteScrollIntent): boolean {
  if (previousPathname == null) return false
  if (previousPathname === nextPathname) return false
  if (normalizeRouteHash(hash)) return false
  return true
}

function isScrollNode(node: unknown): node is ScrollNode {
  return Boolean(node && typeof node === 'object' && 'scrollTop' in node && 'scrollLeft' in node)
}

function scrollWithInstantFallback(scrollTo: ScrollToFn | undefined): void {
  if (typeof scrollTo !== 'function') return
  try {
    scrollTo(INSTANT_TOP)
  } catch {
    try {
      scrollTo(0, 0)
    } catch {
      // Offset assignment below still forces the viewport to the top.
    }
  }
}

function scrollNodeToTop(node: unknown): void {
  if (!isScrollNode(node)) return
  scrollWithInstantFallback(node.scrollTo)
  node.scrollTop = 0
  node.scrollLeft = 0
}

export function resetScrollToTop(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  scrollWithInstantFallback(window.scrollTo.bind(window) as ScrollToFn)
  scrollNodeToTop(document.documentElement)
  scrollNodeToTop(document.body)
  if (document.scrollingElement && document.scrollingElement !== document.documentElement) {
    scrollNodeToTop(document.scrollingElement)
  }

  scrollNodeToTop(document.querySelector(SCROLL_ROOT_SELECTOR))
}
