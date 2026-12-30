import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { InvitePageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <InvitePageSkeleton />
    </DelayedLoadingHold>
  )
}
