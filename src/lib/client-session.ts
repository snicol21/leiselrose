export type ClientSession = {
  role: 'admin' | 'co_admin' | 'client' | null
  homeScreenTip: boolean
  resolved: boolean
}

const SIGNED_OUT: ClientSession = { role: null, homeScreenTip: false, resolved: false }

let sessionRequest: Promise<ClientSession> | null = null
let current: ClientSession = SIGNED_OUT
let generation = 0
let watching = false
const listeners = new Set<() => void>()

function isRole(value: unknown): value is 'admin' | 'co_admin' | 'client' {
  return value === 'admin' || value === 'co_admin' || value === 'client'
}

function publish(next: ClientSession) {
  current = next
  listeners.forEach((listener) => listener())
}

async function fetchClientSession(): Promise<ClientSession> {
  const response = await fetch('/api/account/session', {
    credentials: 'include',
    cache: 'no-store',
  })
  if (!response.ok) return SIGNED_OUT
  const body = (await response.json()) as { role?: unknown; homeScreenTip?: unknown }
  return {
    role: isRole(body.role) ? body.role : null,
    homeScreenTip: body.homeScreenTip === true,
    resolved: true,
  }
}

export function getClientSessionSnapshot(): ClientSession {
  return current
}

export function getServerClientSessionSnapshot(): ClientSession {
  return SIGNED_OUT
}

export function subscribeClientSession(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function loadClientSession(options?: { refresh?: boolean }): Promise<ClientSession> {
  if (options?.refresh) {
    sessionRequest = null
  }
  if (!sessionRequest) {
    const requestGeneration = generation + 1
    generation = requestGeneration
    sessionRequest = fetchClientSession()
      .then((next) => {
        if (requestGeneration !== generation) return current
        publish(next)
        return next
      })
      .catch(() => {
        if (requestGeneration !== generation) return current
        const signedOut = { ...SIGNED_OUT, resolved: true }
        publish(signedOut)
        return signedOut
      })
  }
  return sessionRequest
}

export function refreshClientSession(): Promise<ClientSession> {
  return loadClientSession({ refresh: true })
}

export function watchClientSessionRefresh() {
  if (watching || typeof window === 'undefined') return
  watching = true
  const refresh = () => {
    void refreshClientSession()
  }
  const onVisible = () => {
    if (document.visibilityState === 'visible') refresh()
  }
  window.addEventListener('pageshow', refresh)
  window.addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', onVisible)
}

export function resetClientSessionForTests() {
  sessionRequest = null
  current = SIGNED_OUT
  generation = 0
  watching = false
  listeners.clear()
}
