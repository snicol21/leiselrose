import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'

const REPAINT_CUE = 'translateZ(0)'
export const IOS_ROUTE_REPAINT_SETTLE_MS = 360
const ROUTE_PENDING_SELECTOR = '.site-main, .studio-shell'

type RoutePendingHost = {
  className: string
  matches: (selector: string) => boolean
}

function isRoutePendingHost(node: unknown): node is RoutePendingHost {
  return Boolean(
    node &&
      typeof node === 'object' &&
      'className' in node &&
      typeof (node as RoutePendingHost).className === 'string' &&
      'matches' in node &&
      typeof (node as RoutePendingHost).matches === 'function',
  )
}

type ScrollNode = {
  scrollTop: number
  scrollLeft: number
}

type StyleNode = {
  style: CSSStyleDeclaration & { webkitTransform?: string }
  offsetHeight: number
}

export type IosResumeRepaintHandle = {
  cancel: () => void
}

function isStyleNode(node: unknown): node is StyleNode {
  return Boolean(node && typeof node === 'object' && 'style' in node && 'offsetHeight' in node)
}

function isScrollNode(node: unknown): node is ScrollNode {
  return Boolean(node && typeof node === 'object' && 'scrollTop' in node && 'scrollLeft' in node)
}

function applyRepaintCue(node: StyleNode): void {
  node.style.transform = REPAINT_CUE
  node.style.webkitTransform = REPAINT_CUE
  void node.offsetHeight
  void node.style.webkitTransform
  void node.style.transform
}

function clearRepaintCue(node: StyleNode): void {
  node.style.transform = ''
  node.style.webkitTransform = ''
}

function restoreWindowScroll(top: number, left: number): void {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return
  try {
    window.scrollTo({ top, left, behavior: 'instant' })
  } catch {
    try {
      window.scrollTo(left, top)
    } catch {
      // Keep the captured coordinates. Never fall back to scrolling to the top.
    }
  }
}

function collectPaintTargets(nodes: unknown[]): StyleNode[] {
  const targets: StyleNode[] = []
  for (const node of nodes) {
    if (isStyleNode(node) && !targets.includes(node)) targets.push(node)
  }
  return targets
}

function collectResumePaintTargets(): StyleNode[] {
  if (typeof document === 'undefined') return []
  return collectPaintTargets([
    document.documentElement,
    document.body,
    document.querySelector('main'),
    document.querySelector(SCROLL_ROOT_SELECTOR),
  ])
}

function collectRoutePaintTargets(): StyleNode[] {
  if (typeof document === 'undefined') return []
  return collectPaintTargets([document.querySelector(SCROLL_ROOT_SELECTOR)])
}

export function shouldRepaintOnVisibilityChange(visibilityState: string | undefined): boolean {
  return visibilityState === 'visible'
}

export function shouldRepaintOnPageShow(persisted: boolean | undefined): boolean {
  return persisted === true
}

export function shouldRepaintOnRouteChange(
  previousPathname: string | null | undefined,
  nextPathname: string | null | undefined,
): boolean {
  if (!nextPathname) return false
  if (previousPathname == null) return true
  return previousPathname !== nextPathname
}

export function didClearRoutePending(previousClassName: string | null | undefined, nextClassName: string): boolean {
  const hadPending = Boolean(previousClassName && previousClassName.split(/\s+/).includes('is-route-pending'))
  const hasPending = nextClassName.split(/\s+/).includes('is-route-pending')
  return hadPending && !hasPending
}

export function startIosResumeRepaint(options?: {
  targets?: StyleNode[]
  restoreScrollOnCancel?: boolean
}): IosResumeRepaintHandle {
  const idle: IosResumeRepaintHandle = { cancel() {} }
  if (typeof window === 'undefined' || typeof document === 'undefined') return idle

  const currentY = window.scrollY
  const currentX = window.scrollX
  const rootCandidate = document.querySelector(SCROLL_ROOT_SELECTOR)
  const root = isScrollNode(rootCandidate) ? rootCandidate : null
  const rootTop = root ? root.scrollTop : 0
  const rootLeft = root ? root.scrollLeft : 0
  const targets = options?.targets ?? collectResumePaintTargets()
  const restoreScrollOnCancel = options?.restoreScrollOnCancel !== false

  let cancelled = false
  let frame = 0
  let clearFrame = 0

  const restoreScroll = () => {
    restoreWindowScroll(currentY, currentX)
    if (!root) return
    root.scrollTop = rootTop
    root.scrollLeft = rootLeft
  }

  const clearCues = () => {
    for (const target of targets) clearRepaintCue(target)
  }

  frame = window.requestAnimationFrame(() => {
    if (cancelled) return
    for (const target of targets) applyRepaintCue(target)
    restoreScroll()
    clearFrame = window.requestAnimationFrame(() => {
      if (cancelled) return
      clearCues()
      restoreScroll()
    })
  })

  return {
    cancel() {
      cancelled = true
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(clearFrame)
      clearCues()
      if (restoreScrollOnCancel) restoreScroll()
    },
  }
}

export function bindIosResumeRepaint(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined
  }

  let active: IosResumeRepaintHandle | null = null

  const schedule = () => {
    active?.cancel()
    active = startIosResumeRepaint()
  }

  const onVisibilityChange = () => {
    if (shouldRepaintOnVisibilityChange(document.visibilityState)) schedule()
  }

  const onPageShow = (event: PageTransitionEvent) => {
    if (shouldRepaintOnPageShow(event.persisted)) schedule()
  }

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pageshow', onPageShow as EventListener)

  return () => {
    active?.cancel()
    active = null
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pageshow', onPageShow as EventListener)
  }
}

function startIosRouteScrollRepaint(): IosResumeRepaintHandle {
  return startIosResumeRepaint({
    targets: collectRoutePaintTargets(),
    restoreScrollOnCancel: false,
  })
}

export function startIosRouteRepaint(): IosResumeRepaintHandle {
  const first = startIosRouteScrollRepaint()
  if (typeof window === 'undefined') return first

  let settled: IosResumeRepaintHandle | null = null
  const timer = window.setTimeout(() => {
    first.cancel()
    settled = startIosRouteScrollRepaint()
  }, IOS_ROUTE_REPAINT_SETTLE_MS)

  return {
    cancel() {
      window.clearTimeout(timer)
      first.cancel()
      settled?.cancel()
    },
  }
}

export function bindIosRouteRepaint(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined
  }

  let active: IosResumeRepaintHandle | null = null

  const schedule = () => {
    active?.cancel()
    active = startIosRouteRepaint()
  }

  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName === 'page-enter' || event.animationName === 'page-enter-fade') {
      schedule()
    }
  }

  const observer =
    typeof MutationObserver === 'function'
      ? new MutationObserver((records) => {
          for (const record of records) {
            if (record.type !== 'attributes' || record.attributeName !== 'class') continue
            const target = record.target
            if (!isRoutePendingHost(target)) continue
            if (!target.matches(ROUTE_PENDING_SELECTOR)) continue
            if (didClearRoutePending(record.oldValue, target.className)) schedule()
          }
        })
      : null

  observer?.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class'],
    attributeOldValue: true,
  })
  document.addEventListener('animationend', onAnimationEnd)

  return () => {
    active?.cancel()
    active = null
    observer?.disconnect()
    document.removeEventListener('animationend', onAnimationEnd)
  }
}
