import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { DetailRouteSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <DetailRouteSkeleton />
    </DelayedLoadingHold>
  )
}
