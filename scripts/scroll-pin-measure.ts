export const SCROLL_PIN_TOLERANCE_PX = 2

export type ScrollPinRoute = {
  path: string
  staff: boolean
  studio: boolean
}

export function scrollPinRoutes(lookbookSetPath: string): ScrollPinRoute[] {
  return [
    { path: '/studio', staff: true, studio: true },
    { path: '/studio/earnings', staff: true, studio: true },
    { path: '/studio/appointments', staff: true, studio: true },
    { path: '/studio/clients', staff: true, studio: true },
    { path: '/lookbook', staff: false, studio: false },
    { path: lookbookSetPath, staff: false, studio: false },
    { path: '/', staff: false, studio: false },
  ]
}

export type ScrollPinReport = {
  visualHeight: number
  visualOffsetTop: number
  innerHeight: number
  scrollY: number
  navPresent: boolean
  navBottom: number | null
  navGap: number | null
  backPresent: boolean
  backVisible: boolean
  backBottom: number | null
  backGap: number | null
  topPresent: boolean
  topVisible: boolean
  topBottom: number | null
  topGap: number | null
}

export type ScrollPinBaseline = {
  studio: boolean
  backGap: number | null
  topGap: number | null
}

export const SCROLL_PIN_MEASURE_JS = `(() => {
  const vv = window.visualViewport
  const visualHeight = vv ? vv.height : window.innerHeight
  const visualOffsetTop = vv ? vv.offsetTop : 0
  const visualBottom = visualOffsetTop + visualHeight
  const nav = document.querySelector('.studio-nav')
  const back = document.querySelector('.floating-back')
  const top = document.querySelector('.back-to-top')
  const visible = (node) => {
    if (!(node instanceof HTMLElement)) return false
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    if (Number.parseFloat(style.opacity) < 0.95) return false
    return node.classList.contains('is-visible')
  }
  const navBox = nav instanceof HTMLElement ? nav.getBoundingClientRect() : null
  const backBox = back instanceof HTMLElement ? back.getBoundingClientRect() : null
  const topBox = top instanceof HTMLElement ? top.getBoundingClientRect() : null
  return {
    visualHeight,
    visualOffsetTop,
    innerHeight: window.innerHeight,
    scrollY: (() => {
      const studio = document.documentElement.classList.contains('studio-app-shell')
      const root = document.querySelector('[data-scroll-root]')
      if (studio && root instanceof HTMLElement) return root.scrollTop
      return window.scrollY
    })(),
    navPresent: nav instanceof HTMLElement && getComputedStyle(nav).display !== 'none',
    navBottom: navBox ? navBox.bottom : null,
    navGap: navBox ? visualHeight - navBox.bottom : null,
    backPresent: back instanceof HTMLElement,
    backVisible: visible(back),
    backBottom: backBox ? backBox.bottom : null,
    backGap: backBox ? visualBottom - backBox.bottom : null,
    topPresent: top instanceof HTMLElement,
    topVisible: visible(top),
    topBottom: topBox ? topBox.bottom : null,
    topGap: topBox ? visualBottom - topBox.bottom : null,
  }
})()`

export function scrollPinFailures(
  report: ScrollPinReport,
  baseline: ScrollPinBaseline,
  label: string,
  tolerance = SCROLL_PIN_TOLERANCE_PX,
): string[] {
  const failures: string[] = []
  if (baseline.studio) {
    if (!report.navPresent || report.navBottom == null) {
      failures.push(`${label} studio nav was missing.`)
    } else if (Math.abs(report.navBottom - report.visualHeight) > tolerance) {
      failures.push(
        `${label} studio nav bottom ${report.navBottom.toFixed(1)}px was more than ${tolerance}px from visualViewport.height ${report.visualHeight.toFixed(1)}.`,
      )
    }
  }
  if (report.backVisible && report.backGap != null && baseline.backGap != null) {
    if (Math.abs(report.backGap - baseline.backGap) > tolerance) {
      failures.push(
        `${label} floating back gap ${report.backGap.toFixed(1)}px drifted from ${baseline.backGap.toFixed(1)}px.`,
      )
    }
  }
  if (report.topVisible && report.topGap != null && baseline.topGap != null) {
    if (Math.abs(report.topGap - baseline.topGap) > tolerance) {
      failures.push(
        `${label} back-to-top gap ${report.topGap.toFixed(1)}px drifted from ${baseline.topGap.toFixed(1)}px.`,
      )
    }
  }
  return failures
}
