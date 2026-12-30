import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioSetEditorSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioSetEditorSkeleton />
    </DelayedLoadingHold>
  )
}
