const SAFE_AREA_BOTTOM_VAR = '--safe-area-bottom'
const OVERLAY_LOCK_CLASS = 'is-overlay-open'

function canMeasureSafeArea(): boolean {
  return (
    typeof document !== 'undefined' &&
    Boolean(document.body) &&
    typeof document.body.appendChild === 'function' &&
    typeof getComputedStyle === 'function'
  )
}

export function measureSafeAreaInsetBottom(): number {
  if (!canMeasureSafeArea()) return 0
  const probe = document.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom, 0px)'
  document.body.appendChild(probe)
  const px = Number.parseFloat(getComputedStyle(probe).paddingBottom) || 0
  probe.remove()
  return px
}

function canWriteSafeAreaVar(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.documentElement?.style?.setProperty === 'function'
  )
}

export function readPublishedSafeAreaInsetBottom(): number {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return 0
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(SAFE_AREA_BOTTOM_VAR).trim()
    const parsed = Number.parseFloat(raw)
    return Number.isFinite(parsed) ? parsed : 0
  } catch {
    return 0
  }
}

export function publishSafeAreaInsetBottom(px = measureSafeAreaInsetBottom()): void {
  if (!canWriteSafeAreaVar()) return
  if (document.documentElement.classList?.contains(OVERLAY_LOCK_CLASS)) return
  document.documentElement.style.setProperty(SAFE_AREA_BOTTOM_VAR, `${Math.max(0, px)}px`)
}

export function freezeSafeAreaInsetBottom(): void {
  if (!canWriteSafeAreaVar()) return
  const frozen = Math.max(readPublishedSafeAreaInsetBottom(), measureSafeAreaInsetBottom())
  document.documentElement.style.setProperty(SAFE_AREA_BOTTOM_VAR, `${Math.max(0, frozen)}px`)
}

export function startSafeAreaInsetBottomSync(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined

  let frame = 0
  const timers: number[] = []

  const sync = () => {
    publishSafeAreaInsetBottom()
  }

  const schedule = () => {
    window.cancelAnimationFrame(frame)
    frame = window.requestAnimationFrame(sync)
  }

  sync()
  schedule()
  timers.push(window.setTimeout(sync, 50), window.setTimeout(sync, 300))

  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)
  window.addEventListener('pageshow', schedule)
  window.visualViewport?.addEventListener('resize', schedule)

  return () => {
    window.cancelAnimationFrame(frame)
    for (const timer of timers) window.clearTimeout(timer)
    window.removeEventListener('resize', schedule)
    window.removeEventListener('orientationchange', schedule)
    window.removeEventListener('pageshow', schedule)
    window.visualViewport?.removeEventListener('resize', schedule)
  }
}
