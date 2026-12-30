import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioClientsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioClientsPageSkeleton />
    </DelayedLoadingHold>
  )
}
