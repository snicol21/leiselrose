export const FIXED_CHROME_SELECTOR = '.studio-nav, .back-to-top, .floating-back'

const PHONE_PWA_MEDIA = '(max-width: 768px), (display-mode: standalone)'

function phoneOrPwaShell(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(PHONE_PWA_MEDIA).matches
}

export function recommitFixedChrome(root: ParentNode | null | undefined): number {
  if (!root) return 0
  const keepStudioNavUntransformed = phoneOrPwaShell()
  const nodes = root.querySelectorAll<HTMLElement>(FIXED_CHROME_SELECTOR)
  for (const node of nodes) {
    if (keepStudioNavUntransformed && node.classList.contains('studio-nav')) {
      node.style.transform = 'none'
    } else {
      node.style.transform = 'translate3d(0, 0, 0)'
    }
    void node.getBoundingClientRect()
  }
  return nodes.length
}
