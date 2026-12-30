import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { LoginPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <LoginPageSkeleton />
    </DelayedLoadingHold>
  )
}
