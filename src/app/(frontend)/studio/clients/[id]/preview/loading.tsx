import { BackBreadcrumbBarSkeleton } from '@/components/BackBreadcrumbBarSkeleton'
import { MyNailsPageSkeleton } from '@/components/RouteSkeletons'

export default function Loading() {
  return (
    <>
      <BackBreadcrumbBarSkeleton />
      <MyNailsPageSkeleton />
    </>
  )
}
