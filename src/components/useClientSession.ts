'use client'

import { useEffect, useState } from 'react'
import { loadClientSession, type ClientSession } from '@/lib/client-session'

const SIGNED_OUT: ClientSession = { role: null, homeScreenTip: false }

export function useClientSession(): ClientSession {
  const [session, setSession] = useState<ClientSession>(SIGNED_OUT)

  useEffect(() => {
    let cancelled = false
    void loadClientSession().then((next) => {
      if (!cancelled) setSession(next)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return session
}
