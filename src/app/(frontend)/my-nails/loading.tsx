import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { MyNailsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <MyNailsPageSkeleton />
    </DelayedLoadingHold>
  )
}
