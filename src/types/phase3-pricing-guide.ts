/**
 * Phase 3 placeholder — PricingGuide is intentionally not part of the Phase 1 UI.
 * Future collection sketch:
 *
 * PricingGuide
 * - technique
 * - shape
 * - length
 * - basePriceCents
 * - addOnPriceCents
 * - notes
 *
 * Keep this type here so later work can land without reshaping Phase 1 screens.
 */
export type PricingGuideDraft = {
  technique: string
  shape: string
  length: string
  basePriceCents: number
  addOnPriceCents?: number
  notes?: string
}
