'use client'

import { useEffect, useSyncExternalStore } from 'react'
import {
  getClientSessionSnapshot,
  getServerClientSessionSnapshot,
  loadClientSession,
  subscribeClientSession,
  watchClientSessionRefresh,
  type ClientSession,
} from '@/lib/client-session'

export function useClientSession(): ClientSession {
  const session = useSyncExternalStore(
    subscribeClientSession,
    getClientSessionSnapshot,
    getServerClientSessionSnapshot,
  )

  useEffect(() => {
    watchClientSessionRefresh()
    void loadClientSession()
  }, [])

  return session
}
