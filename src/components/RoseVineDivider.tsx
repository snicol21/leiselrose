import { useId } from 'react'
import { RoseDividerDraw } from './RoseDividerDraw'
import { sectionDividerVariantForId } from '@/lib/heading-divider-slot'
import type { HeadingDividerVariant } from '@/lib/heading-divider'

export function RoseVineDivider({
  variant = 'auto',
}: {
  variant?: HeadingDividerVariant | 'auto'
}) {
  const id = useId()
  const resolved = variant === 'auto' ? sectionDividerVariantForId(id) : variant
  return <RoseDividerDraw variant={resolved} />
}
