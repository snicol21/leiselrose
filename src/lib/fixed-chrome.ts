import { isStudioAppShellActive } from '@/lib/studio-app-shell'

export const FIXED_CHROME_SELECTOR = '.studio-nav, .back-to-top, .floating-back'
const VIEWPORT_HEAL_GAP_PX = 40
const BROWSER_TOOLBAR_GAP_PX = 120
export const CHROME_UNPIN_GAP_PX = 8
export const CHROME_PIN_VERIFY_PX = 2
export const SCROLL_IDLE_MS = 120
const VIEWPORT_HEAL_SELECTOR = '.fixed-chrome-heal'
const KEYBOARD_INSET_IGNORE_PX = 100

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

export function keyboardInsetPx(
  maxHeight: number,
  innerHeight: number,
  visualHeight?: number | null,
): number {
  const layoutGap =
    Number.isFinite(maxHeight) && Number.isFinite(innerHeight) ? maxHeight - innerHeight : 0
  const visualGap =
    typeof visualHeight === 'number' && Number.isFinite(visualHeight) && Number.isFinite(maxHeight)
      ? maxHeight - visualHeight
      : 0
  return Math.max(0, layoutGap, visualGap)
}

export function shouldIgnoreViewportChromeSync(
  fieldFocused: boolean,
  keyboardSession: boolean,
  keyboardInset: number,
): boolean {
  if (fieldFocused || keyboardSession) return false
  return keyboardInset < KEYBOARD_INSET_IGNORE_PX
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

export function chromeLooksUnpinned(doc: Document | null | undefined): boolean {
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

export function shouldRunIdleUnpinnedCheck(
  fieldFocused: boolean,
  touchActive: boolean,
  scrollActive: boolean,
): boolean {
  return !fieldFocused && !touchActive && !scrollActive
}

export function shouldHealIdleUnpinnedChrome(fieldFocused: boolean, chromeUnpinned: boolean): boolean {
  return !fieldFocused && chromeUnpinned
}

export function chromePinnedWithin(
  innerHeight: number,
  chromeBottom: number,
  maxGapPx = CHROME_PIN_VERIFY_PX,
): boolean {
  if (!Number.isFinite(innerHeight) || !Number.isFinite(chromeBottom)) return false
  return Math.abs(innerHeight - chromeBottom) <= maxGapPx
}

export function visualViewportOffsetTop(view: Window | null | undefined): number {
  const offset = view?.visualViewport?.offsetTop
  if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0
  return Math.max(0, offset)
}

function restoreWindowScroll(view: Window, top: number, left: number): void {
  if (typeof view.scrollTo !== 'function') return
  try {
    view.scrollTo({ top, left, behavior: 'instant' })
  } catch {
    view.scrollTo(left, top)
  }
}

function resetIdleChromeOffsets(doc: Document | null | undefined): void {
  if (!doc) return
  const healer = doc.querySelector(VIEWPORT_HEAL_SELECTOR)
  if (healer instanceof HTMLElement) healer.style.display = 'none'
}

function healStuckViewport(
  doc: Document | null | undefined,
  maxHeight: number,
  alreadyUnpinned = false,
): boolean {
  if (!doc || typeof window === 'undefined') return false
  if (isStudioAppShellActive(doc.documentElement)) return false
  const fieldFocused = fieldRaisesKeyboard(doc.activeElement)
  const stuckHeight = shouldHealStuckViewport(
    maxHeight,
    window.innerHeight,
    fieldFocused,
    standaloneShell(),
  )
  if (!stuckHeight && (fieldFocused || !(alreadyUnpinned || chromeLooksUnpinned(doc)))) return false
  const healer = doc.querySelector(VIEWPORT_HEAL_SELECTOR)
  if (!(healer instanceof HTMLElement)) return false
  const top = window.scrollY
  const left = window.scrollX
  healer.style.display = 'block'
  void healer.offsetHeight
  healer.style.display = 'none'
  restoreWindowScroll(window, top, left)
  return true
}

function resetStuckVisualViewport(doc: Document | null | undefined): boolean {
  if (!doc || typeof window === 'undefined') return false
  if (isStudioAppShellActive(doc.documentElement)) return false
  if (fieldRaisesKeyboard(doc.activeElement)) return false
  if (visualViewportOffsetTop(window) <= 1) return false
  restoreWindowScroll(window, window.scrollY, window.scrollX)
  return true
}

export function recommitFixedChrome(root: ParentNode | null | undefined): number {
  if (!root) return 0
  if (typeof document !== 'undefined' && isStudioAppShellActive(document.documentElement)) return 0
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

function skipStudioShellHeal(
  doc: Document | null | undefined,
): { healed: boolean; resetOffset: boolean; chrome: number } | null {
  if (!doc || !isStudioAppShellActive(doc.documentElement)) return null
  resetIdleChromeOffsets(doc)
  return { healed: false, resetOffset: false, chrome: 0 }
}

export function syncFixedChrome(
  doc: Document | null | undefined,
  maxHeight: number,
  allowHeal = false,
): { healed: boolean; resetOffset: boolean; chrome: number } {
  if (!doc) return { healed: false, resetOffset: false, chrome: 0 }
  const skipped = skipStudioShellHeal(doc)
  if (skipped) return skipped
  const fieldFocused = fieldRaisesKeyboard(doc.activeElement)
  if (!allowHeal && !fieldFocused) resetIdleChromeOffsets(doc)
  const healed = allowHeal ? healStuckViewport(doc, maxHeight) : false
  const resetOffset = allowHeal ? resetStuckVisualViewport(doc) : false
  const chrome = recommitFixedChrome(doc)
  return { healed, resetOffset, chrome }
}

export function healIdleUnpinnedChrome(
  doc: Document | null | undefined,
  maxHeight: number,
): { healed: boolean; resetOffset: boolean; chrome: number } {
  if (!doc) return { healed: false, resetOffset: false, chrome: 0 }
  const skipped = skipStudioShellHeal(doc)
  if (skipped) return skipped
  const fieldFocused = fieldRaisesKeyboard(doc.activeElement)
  if (!shouldHealIdleUnpinnedChrome(fieldFocused, true)) {
    return { healed: false, resetOffset: false, chrome: 0 }
  }
  const healed = healStuckViewport(doc, maxHeight, true)
  const resetOffset = resetStuckVisualViewport(doc)
  const chrome = recommitFixedChrome(doc)
  return { healed, resetOffset, chrome }
}
