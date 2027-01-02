import {
  APP_BUILD_ENDPOINT,
  APP_BUILD_META_NAME,
  BUILD_SKEW_RELOAD_KEY,
  sanitizeAppBuildId,
} from './app-build'

function readRunningBuildId(doc: Pick<Document, 'querySelector'> = document): string {
  const meta = doc.querySelector(`meta[name="${APP_BUILD_META_NAME}"]`)
  if (!(meta instanceof Element)) return ''
  return sanitizeAppBuildId(meta.getAttribute('content'))
}

function isFormEntryActive(doc: Pick<Document, 'activeElement'> = document): boolean {
  const active = doc.activeElement
  if (!(active instanceof HTMLElement)) return false
  const tag = active.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return active.isContentEditable
}

function isUploadInProgress(doc: Pick<Document, 'querySelector'> = document): boolean {
  return Boolean(doc.querySelector('.upload-progress-meter'))
}

function shouldDeferBuildReload(
  doc: Pick<Document, 'activeElement' | 'querySelector'> = document,
): boolean {
  return isFormEntryActive(doc) || isUploadInProgress(doc)
}

export function shouldReloadForBuildSkew(
  runningBuildId: string,
  serverBuildId: string,
  alreadyReloadedFor: string | null,
): boolean {
  if (!runningBuildId || !serverBuildId) return false
  if (runningBuildId === serverBuildId) return false
  if (alreadyReloadedFor === serverBuildId) return false
  return true
}

export function bindBuildSkewRecovery(
  target: Pick<Window, 'addEventListener' | 'removeEventListener' | 'location' | 'sessionStorage'> = window,
  doc: Document = document,
): () => void {
  if (typeof window === 'undefined') return () => undefined

  let checking = false

  const readReloadGuard = () => {
    try {
      return target.sessionStorage.getItem(BUILD_SKEW_RELOAD_KEY)
    } catch {
      return null
    }
  }

  const writeReloadGuard = (buildId: string) => {
    try {
      target.sessionStorage.setItem(BUILD_SKEW_RELOAD_KEY, buildId)
    } catch {
      return
    }
  }

  const clearReloadGuard = () => {
    try {
      target.sessionStorage.removeItem(BUILD_SKEW_RELOAD_KEY)
    } catch {
      return
    }
  }

  const checkBuild = async () => {
    if (checking) return
    if (doc.visibilityState === 'hidden') return
    checking = true
    try {
      const runningBuildId = readRunningBuildId(doc)
      if (!runningBuildId) return
      const response = await fetch(APP_BUILD_ENDPOINT, { cache: 'no-store' })
      if (!response.ok) return
      const body = (await response.json()) as { buildId?: unknown }
      const serverBuildId = sanitizeAppBuildId(typeof body.buildId === 'string' ? body.buildId : '')
      if (!serverBuildId) return
      if (runningBuildId === serverBuildId) {
        clearReloadGuard()
        return
      }
      if (shouldDeferBuildReload(doc)) return
      if (!shouldReloadForBuildSkew(runningBuildId, serverBuildId, readReloadGuard())) return
      writeReloadGuard(serverBuildId)
      target.location.reload()
    } catch {
      return
    } finally {
      checking = false
    }
  }

  const onVisible = () => {
    if (doc.visibilityState === 'visible') void checkBuild()
  }

  doc.addEventListener('visibilitychange', onVisible)
  void checkBuild()

  return () => {
    doc.removeEventListener('visibilitychange', onVisible)
  }
}
