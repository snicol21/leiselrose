import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'

const REPAINT_CUE = 'translateZ(0)'

type StyleNode = {
  style: CSSStyleDeclaration & { webkitTransform?: string }
  offsetHeight: number
}

function isStyleNode(node: unknown): node is StyleNode {
  return Boolean(node && typeof node === 'object' && 'style' in node && 'offsetHeight' in node)
}

function applyRepaintCue(node: StyleNode): void {
  node.style.transform = REPAINT_CUE
  node.style.webkitTransform = REPAINT_CUE
  void node.offsetHeight
}

function clearRepaintCue(node: StyleNode): void {
  node.style.transform = ''
  node.style.webkitTransform = ''
}

export function collectRoutePaintTargets(scope: ParentNode | Document = document): StyleNode[] {
  const nodes: unknown[] = [
    scope.querySelector(SCROLL_ROOT_SELECTOR),
    scope.querySelector('main'),
    scope.querySelector('.page-enter'),
    scope.querySelector('.site-main'),
  ]
  const targets: StyleNode[] = []
  for (const node of nodes) {
    if (isStyleNode(node) && !targets.includes(node)) targets.push(node)
  }
  return targets
}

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
  const targets = collectRoutePaintTargets(scope)
  let cancelled = false
  let frame = 0
  let clearFrame = 0

  frame = window.requestAnimationFrame(() => {
    if (cancelled) return
    for (const target of targets) applyRepaintCue(target)
    clearFrame = window.requestAnimationFrame(() => {
      if (cancelled) return
      for (const target of targets) clearRepaintCue(target)
      recoverStuckRoutePaint(scope)
    })
  })

  return {
    cancel() {
      cancelled = true
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(clearFrame)
      for (const target of targets) clearRepaintCue(target)
    },
  }
}
