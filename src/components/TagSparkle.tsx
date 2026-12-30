import { TAG_SPARKLE_PATH, isFeaturedSparkleTag } from '@/lib/rose-draw'
import './rose-draw.css'

export function TagSparkle({ label }: { label: string }) {
  if (!isFeaturedSparkleTag(label)) return null
  return (
    <svg className="tag-sparkle" viewBox="-8 -8 16 16" width={12} height={12} aria-hidden="true" focusable="false">
      <path d={TAG_SPARKLE_PATH} fill="none" stroke="#F4B2A1" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
