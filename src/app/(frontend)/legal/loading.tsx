import { Skeleton, SkeletonScreen } from '@/components/Skeleton'

export default function Loading() {
  return (
    <SkeletonScreen label="Loading legal notes">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
    </SkeletonScreen>
  )
}
