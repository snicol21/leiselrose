import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { HomePageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <HomePageSkeleton />
    </DelayedLoadingHold>
  )
}
