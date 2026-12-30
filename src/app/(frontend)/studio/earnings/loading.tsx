import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioEarningsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioEarningsPageSkeleton />
    </DelayedLoadingHold>
  )
}
