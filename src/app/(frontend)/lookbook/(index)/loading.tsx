import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { LookbookPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <LookbookPageSkeleton />
    </DelayedLoadingHold>
  )
}
