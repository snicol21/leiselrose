import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { AboutPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <AboutPageSkeleton />
    </DelayedLoadingHold>
  )
}
