const CHUNK_RELOAD_KEY = 'leiselrose:chunk-reload'

const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  if (typeof error === 'string') return CHUNK_ERROR_PATTERN.test(error)
  if (typeof error === 'object') {
    const record = error as { name?: unknown; message?: unknown }
    const name = typeof record.name === 'string' ? record.name : ''
    const message = typeof record.message === 'string' ? record.message : ''
    return name === 'ChunkLoadError' || CHUNK_ERROR_PATTERN.test(message)
  }
  return false
}

export function shouldReloadForChunkError(
  error: unknown,
  alreadyReloaded: boolean,
): boolean {
  return isChunkLoadError(error) && !alreadyReloaded
}

export function bindChunkLoadRecovery(
  target: Pick<Window, 'addEventListener' | 'removeEventListener' | 'location' | 'sessionStorage'> = window,
): () => void {
  if (typeof window === 'undefined') return () => undefined

  const reloadOnce = (error: unknown) => {
    let alreadyReloaded = false
    try {
      alreadyReloaded = target.sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1'
    } catch {
      alreadyReloaded = false
    }
    if (!shouldReloadForChunkError(error, alreadyReloaded)) return
    try {
      target.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1')
    } catch {
      // Reload anyway so a stale chunk cannot leave a blank screen.
    }
    target.location.reload()
  }

  const onError = (event: Event) => {
    const errorEvent = event as ErrorEvent
    reloadOnce(errorEvent.error || errorEvent.message)
  }

  const onRejection = (event: Event) => {
    const rejection = event as PromiseRejectionEvent
    reloadOnce(rejection.reason)
  }

  target.addEventListener('error', onError)
  target.addEventListener('unhandledrejection', onRejection)

  const clearTimer = window.setTimeout(() => {
    try {
      target.sessionStorage.removeItem(CHUNK_RELOAD_KEY)
    } catch {
      // Ignore storage access errors in private mode.
    }
  }, 10_000)

  return () => {
    window.clearTimeout(clearTimer)
    target.removeEventListener('error', onError)
    target.removeEventListener('unhandledrejection', onRejection)
  }
}
