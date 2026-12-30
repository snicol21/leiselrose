import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { StudioAppointmentsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <StudioAppointmentsPageSkeleton />
    </DelayedLoadingHold>
  )
}
