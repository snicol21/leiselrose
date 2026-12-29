export const CLIP_DOWNLOAD_CONCURRENCY = 4
export const CLIP_PRELOAD_ROOT_MARGIN = '100% 0px 200% 0px'
// Home stacks several rows and horizontal strips, so it looks ahead about one
// viewport below (roughly the next one to two rows) instead of two.
const HOME_CLIP_PRELOAD_ROOT_MARGIN = '100% 0px 100% 0px'
const HOME_CLIP_IDLE_SCREENS = 2
export const CLIP_PLAY_ROOT_MARGIN = '0px'
export const CLIP_PAUSE_ROOT_MARGIN = '100% 0px 100% 0px'
export const CLIP_STRICT_ROOT_MARGIN = '80px'
const CLIP_IDLE_TIMEOUT_MS = 500
const CLIP_IDLE_FALLBACK_MS = 180
const CLIP_IDLE_SCREENS = 2.5

type NetworkInformationLike = {
  saveData?: boolean
  effectiveType?: string
}

type NavigatorWithConnection = Navigator & {
  connection?: NetworkInformationLike
  mozConnection?: NetworkInformationLike
  webkitConnection?: NetworkInformationLike
}

type QueueItem = {
  start: () => void
  cancelled: boolean
}

let activeDownloads = 0
const waitingDownloads: QueueItem[] = []

function connectionOf(nav: NavigatorWithConnection | undefined): NetworkInformationLike | undefined {
  if (!nav) return undefined
  return nav.connection || nav.mozConnection || nav.webkitConnection
}

export function prefersConstrainedMediaNetwork(
  nav: Navigator | undefined = typeof navigator === 'undefined' ? undefined : navigator,
): boolean {
  const connection = connectionOf(nav as NavigatorWithConnection | undefined)
  if (!connection) return false
  if (connection.saveData) return true
  const effectiveType = connection.effectiveType
  return effectiveType === 'slow-2g' || effectiveType === '2g' || effectiveType === '3g'
}

export function afterPageIdle(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const idleWindow = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
    cancelIdleCallback?: (id: number) => void
  }
  if (typeof idleWindow.requestIdleCallback === 'function') {
    const id = idleWindow.requestIdleCallback(callback, { timeout: CLIP_IDLE_TIMEOUT_MS })
    return () => idleWindow.cancelIdleCallback?.(id)
  }
  const timer = window.setTimeout(callback, CLIP_IDLE_FALLBACK_MS)
  return () => window.clearTimeout(timer)
}

function isHomePath(pathname = typeof window === 'undefined' ? '' : window.location.pathname): boolean {
  return pathname === '/'
}

export function clipPreloadRootMargin(pathname?: string): string {
  return isHomePath(pathname) ? HOME_CLIP_PRELOAD_ROOT_MARGIN : CLIP_PRELOAD_ROOT_MARGIN
}

function clipIdleScreens(pathname?: string): number {
  return isHomePath(pathname) ? HOME_CLIP_IDLE_SCREENS : CLIP_IDLE_SCREENS
}

export function isInIdlePreloadRange(
  element: Element,
  viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight,
  screens = clipIdleScreens(),
  viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth,
): boolean {
  if (!viewportHeight) return false
  const rect = element.getBoundingClientRect()
  // Cards scrolled out of a horizontal strip are not ahead of the vertical scroll.
  if (viewportWidth && (rect.right <= 0 || rect.left >= viewportWidth)) return false
  return rect.bottom > -viewportHeight && rect.top < viewportHeight * screens
}

function pumpClipDownloads() {
  while (activeDownloads < CLIP_DOWNLOAD_CONCURRENCY && waitingDownloads.length) {
    const next = waitingDownloads.shift()
    if (!next || next.cancelled) continue
    activeDownloads += 1
    next.start()
  }
}

export function enqueueClipDownload(start: () => void): () => void {
  const item: QueueItem = { start, cancelled: false }
  waitingDownloads.push(item)
  pumpClipDownloads()
  return () => {
    item.cancelled = true
  }
}

export function startClipDownloadNow(start: () => void) {
  activeDownloads += 1
  start()
}

export function releaseClipDownload() {
  if (activeDownloads > 0) activeDownloads -= 1
  pumpClipDownloads()
}

export function resetClipDownloadQueueForTests() {
  activeDownloads = 0
  waitingDownloads.length = 0
}

export function clipDownloadQueueStateForTests() {
  return { activeDownloads, waiting: waitingDownloads.filter((item) => !item.cancelled).length }
}
