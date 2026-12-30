import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { LegalPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <LegalPageSkeleton />
    </DelayedLoadingHold>
  )
}
