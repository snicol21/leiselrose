'use client'

import { HomeScreenTip } from './HomeScreenTip'
import { useClientSession } from './useClientSession'

export function HomeScreenTipGate() {
  const session = useClientSession()
  if (!session.homeScreenTip) return null
  return <HomeScreenTip />
}
