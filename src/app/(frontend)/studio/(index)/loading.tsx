import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioHomeSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioHomeSkeleton />
    </DelayedLoadingHold>
  )
}
