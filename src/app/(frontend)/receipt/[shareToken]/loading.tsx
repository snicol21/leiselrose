import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { ReceiptRouteSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <DelayedLoadingHold>
      <ReceiptRouteSkeleton />
    </DelayedLoadingHold>
  )
}
