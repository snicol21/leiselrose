import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioSmsTestPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioSmsTestPageSkeleton />
    </DelayedLoadingHold>
  )
}
