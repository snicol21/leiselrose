import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { ReferPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <ReferPageSkeleton />
    </DelayedLoadingHold>
  )
}
