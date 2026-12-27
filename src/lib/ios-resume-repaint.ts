import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'

const REPAINT_CUE = 'translateZ(0)'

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

function collectPaintTargets(): StyleNode[] {
  if (typeof document === 'undefined') return []
  const nodes: unknown[] = [
    document.documentElement,
    document.body,
    document.querySelector('main'),
    document.querySelector(SCROLL_ROOT_SELECTOR),
    document.querySelector('.page-enter'),
  ]
  const targets: StyleNode[] = []
  for (const node of nodes) {
    if (isStyleNode(node) && !targets.includes(node)) targets.push(node)
  }
  return targets
}

export function shouldRepaintOnVisibilityChange(visibilityState: string | undefined): boolean {
  return visibilityState === 'visible'
}

export function shouldRepaintOnPageShow(persisted: boolean | undefined): boolean {
  return persisted === true
}

export function startIosResumeRepaint(): IosResumeRepaintHandle {
  const idle: IosResumeRepaintHandle = { cancel() {} }
  if (typeof window === 'undefined' || typeof document === 'undefined') return idle

  const currentY = window.scrollY
  const currentX = window.scrollX
  const rootCandidate = document.querySelector(SCROLL_ROOT_SELECTOR)
  const root = isScrollNode(rootCandidate) ? rootCandidate : null
  const rootTop = root ? root.scrollTop : 0
  const rootLeft = root ? root.scrollLeft : 0
  const targets = collectPaintTargets()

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
      restoreScroll()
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
