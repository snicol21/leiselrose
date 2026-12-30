export type ClientSession = {
  role: 'admin' | 'co_admin' | 'client' | null
  homeScreenTip: boolean
}

const SIGNED_OUT: ClientSession = { role: null, homeScreenTip: false }

let sessionRequest: Promise<ClientSession> | null = null

function isRole(value: unknown): value is 'admin' | 'co_admin' | 'client' {
  return value === 'admin' || value === 'co_admin' || value === 'client'
}

export function loadClientSession(): Promise<ClientSession> {
  if (!sessionRequest) {
    sessionRequest = fetch('/api/account/session', {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) return SIGNED_OUT
        const body = (await response.json()) as { role?: unknown; homeScreenTip?: unknown }
        return {
          role: isRole(body.role) ? body.role : null,
          homeScreenTip: body.homeScreenTip === true,
        }
      })
      .catch(() => SIGNED_OUT)
  }
  return sessionRequest
}
