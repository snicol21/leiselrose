import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioSetsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioSetsPageSkeleton />
    </DelayedLoadingHold>
  )
}
