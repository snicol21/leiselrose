import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioActivityPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioActivityPageSkeleton />
    </DelayedLoadingHold>
  )
}
