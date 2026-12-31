export const FIXED_CHROME_SELECTOR = '.studio-nav, .back-to-top, .floating-back'
const VIEWPORT_HEAL_GAP_PX = 40
const BROWSER_TOOLBAR_GAP_PX = 120
const CHROME_UNPIN_GAP_PX = 8
const VIEWPORT_HEAL_SELECTOR = '.fixed-chrome-heal'

const PHONE_PWA_MEDIA = '(max-width: 768px), (display-mode: standalone)'
const NON_KEYBOARD_INPUT =
  /^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/i

function phoneOrPwaShell(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia(PHONE_PWA_MEDIA).matches
}

export function fieldRaisesKeyboard(node: EventTarget | null): boolean {
  if (!node || typeof node !== 'object') return false
  const field = node as {
    tagName?: string
    type?: string
    readOnly?: boolean
    disabled?: boolean
    isContentEditable?: boolean
  }
  const tag = (field.tagName || '').toUpperCase()
  if (tag === 'TEXTAREA') return !field.readOnly && !field.disabled
  if (tag === 'SELECT') return !field.disabled
  if (tag === 'INPUT') {
    if (field.readOnly || field.disabled) return false
    return !NON_KEYBOARD_INPUT.test(field.type || 'text')
  }
  return Boolean(field.isContentEditable)
}

export function shouldHealStuckViewport(
  maxHeight: number,
  innerHeight: number,
  fieldFocused: boolean,
  standalone = false,
): boolean {
  if (fieldFocused) return false
  if (!Number.isFinite(maxHeight) || !Number.isFinite(innerHeight)) return false
  const gap = maxHeight - innerHeight
  return standalone ? gap > VIEWPORT_HEAL_GAP_PX : gap > BROWSER_TOOLBAR_GAP_PX
}

function standaloneShell(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false
  if (document.documentElement.getAttribute('data-pwa-standalone') === 'true') return true
  try {
    return window.matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}

function chromeLooksUnpinned(doc: Document | null | undefined): boolean {
  if (!doc || typeof window === 'undefined') return false
  const nav = doc.querySelector('.studio-nav')
  if (nav instanceof HTMLElement) {
    return window.innerHeight - nav.getBoundingClientRect().bottom > CHROME_UNPIN_GAP_PX
  }
  const back = doc.querySelector('.floating-back.is-visible, .back-to-top.is-visible')
  if (!(back instanceof HTMLElement)) return false
  const bottom = Number.parseFloat(getComputedStyle(back).bottom) || 0
  return window.innerHeight - back.getBoundingClientRect().bottom - bottom > CHROME_UNPIN_GAP_PX
}

export function visualViewportOffsetTop(view: Window | null | undefined): number {
  const offset = view?.visualViewport?.offsetTop
  return typeof offset === 'number' && Number.isFinite(offset) ? offset : 0
}

function restoreWindowScroll(view: Window, top: number, left: number): void {
  if (typeof view.scrollTo !== 'function') return
  try {
    view.scrollTo({ top, left, behavior: 'instant' })
  } catch {
    view.scrollTo(left, top)
  }
}

function healStuckViewport(doc: Document | null | undefined, maxHeight: number): boolean {
  if (!doc || typeof window === 'undefined') return false
  const fieldFocused = fieldRaisesKeyboard(doc.activeElement)
  const stuckHeight = shouldHealStuckViewport(
    maxHeight,
    window.innerHeight,
    fieldFocused,
    standaloneShell(),
  )
  if (!stuckHeight && (fieldFocused || !chromeLooksUnpinned(doc))) return false
  const healer = doc.querySelector(VIEWPORT_HEAL_SELECTOR)
  if (!(healer instanceof HTMLElement)) return false
  const top = window.scrollY
  const left = window.scrollX
  const previous = healer.style.display
  healer.style.display = 'none'
  void healer.offsetHeight
  healer.style.display = previous
  restoreWindowScroll(window, top, left)
  return true
}

function resetStuckVisualViewport(doc: Document | null | undefined): boolean {
  if (!doc || typeof window === 'undefined') return false
  if (fieldRaisesKeyboard(doc.activeElement)) return false
  if (visualViewportOffsetTop(window) <= 1) return false
  restoreWindowScroll(window, window.scrollY, window.scrollX)
  return true
}

export function recommitFixedChrome(root: ParentNode | null | undefined): number {
  if (!root) return 0
  const keepStudioNavUntransformed = phoneOrPwaShell()
  const nodes = root.querySelectorAll<HTMLElement>(FIXED_CHROME_SELECTOR)
  for (const node of nodes) {
    if (node.classList.contains('back-to-top') || node.classList.contains('floating-back')) {
      node.style.transform = 'none'
    } else if (keepStudioNavUntransformed && node.classList.contains('studio-nav')) {
      node.style.transform = 'none'
    } else {
      node.style.transform = 'translate3d(0, 0, 0)'
    }
    void node.getBoundingClientRect()
  }
  return nodes.length
}

export function syncFixedChrome(
  doc: Document | null | undefined,
  maxHeight: number,
): { healed: boolean; resetOffset: boolean; chrome: number } {
  if (!doc) return { healed: false, resetOffset: false, chrome: 0 }
  const healed = healStuckViewport(doc, maxHeight)
  const resetOffset = resetStuckVisualViewport(doc)
  const chrome = recommitFixedChrome(doc)
  return { healed, resetOffset, chrome }
}
