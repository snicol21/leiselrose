import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioAdminsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioAdminsPageSkeleton />
    </DelayedLoadingHold>
  )
}
