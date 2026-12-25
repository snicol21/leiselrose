export const FIXED_CHROME_SELECTOR = '.studio-nav, .back-to-top, .floating-back'

export function recommitFixedChrome(root: ParentNode | null | undefined): number {
  if (!root) return 0
  const nodes = root.querySelectorAll<HTMLElement>(FIXED_CHROME_SELECTOR)
  for (const node of nodes) {
    node.style.transform = 'translate3d(0, 0, 0)'
    void node.getBoundingClientRect()
  }
  return nodes.length
}
