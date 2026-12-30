import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioSmsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioSmsPageSkeleton />
    </DelayedLoadingHold>
  )
}
