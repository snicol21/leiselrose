const PWA_SW_URL = '/sw.js'
const PWA_SW_UPDATE_INTERVAL_MS = 60 * 60 * 1000

export function shouldRegisterServiceWorker(
  hasServiceWorker: boolean,
  nodeEnv: string | undefined,
): boolean {
  return hasServiceWorker && nodeEnv === 'production'
}

export async function registerLeiselroseServiceWorker(
  swContainer: ServiceWorkerContainer = navigator.serviceWorker,
): Promise<ServiceWorkerRegistration | null> {
  const registration = await swContainer.register(PWA_SW_URL, {
    scope: '/',
    updateViaCache: 'none',
  })

  const requestUpdate = () => {
    void registration.update()
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') requestUpdate()
  }

  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('focus', requestUpdate)
  window.setInterval(requestUpdate, PWA_SW_UPDATE_INTERVAL_MS)

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    if (!worker) return
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && swContainer.controller) {
        worker.postMessage({ type: 'SKIP_WAITING' })
      }
    })
  })

  requestUpdate()
  return registration
}
