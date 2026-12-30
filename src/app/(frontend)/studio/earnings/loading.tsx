import { Skeleton, SkeletonScreen, StatGridSkeleton } from '@/components/Skeleton'

export default function Loading() {
  return (
    <SkeletonScreen label="Loading earnings" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <StatGridSkeleton count={4} />
    </SkeletonScreen>
  )
}
