import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioClientHistorySkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioClientHistorySkeleton />
    </DelayedLoadingHold>
  )
}
