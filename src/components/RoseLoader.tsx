import { LOADER_LEAF_PATH, LOADER_STEM_PATH, SPIRAL_ROSE_PATH } from '@/lib/rose-draw'
import './rose-draw.css'

export function RoseLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="rose-loader" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      <svg viewBox="0 0 60 70" width={60} height={70} aria-hidden="true" focusable="false">
        <path
          className="rose-draw-path"
          d={SPIRAL_ROSE_PATH}
          pathLength={1}
          fill="none"
          stroke="#F4B2A1"
          strokeWidth={1.45}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="rose-draw-path"
          d={LOADER_STEM_PATH}
          pathLength={1}
          fill="none"
          stroke="#F4B2A1"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          className="rose-draw-path"
          d={LOADER_LEAF_PATH}
          pathLength={1}
          fill="none"
          stroke="#F4B2A1"
          strokeWidth={1.35}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}
