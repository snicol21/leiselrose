import { cache } from 'react'
import { sectionDividerVariantAt, type HeadingDividerVariant } from '@/lib/heading-divider'

const getSectionDividerRegistry = cache(() => ({
  ids: [] as string[],
  variants: new Map<string, HeadingDividerVariant>(),
}))

export function sectionDividerVariantForId(id: string): HeadingDividerVariant {
  const registry = getSectionDividerRegistry()
  const existing = registry.variants.get(id)
  if (existing) return existing
  const variant = sectionDividerVariantAt(registry.ids.length)
  registry.ids.push(id)
  registry.variants.set(id, variant)
  return variant
}
