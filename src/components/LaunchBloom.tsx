import launchRose from '@/lib/launch-rose.json'
import { LOADER_LEAF_PATH, LOADER_STEM_PATH, SPIRAL_ROSE_PATH } from '@/lib/rose-draw'
import './rose-draw.css'

export function LaunchBloom({ label = 'Opening Leisel Rose' }: { label?: string }) {
  const budL = launchRose.firstFrame.find((path) => path.id === 'budL')
  const budR = launchRose.firstFrame.find((path) => path.id === 'budR')
  const budIn = launchRose.firstFrame.find((path) => path.id === 'budIn')
  const budIn2 = launchRose.firstFrame.find((path) => path.id === 'budIn2')

  return (
    <div className="launch-bloom" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      <svg
        viewBox={launchRose.viewBox}
        width={launchRose.cssWidth}
        height={launchRose.cssHeight}
        aria-hidden="true"
        focusable="false"
      >
        <path className="launch-stem" d={LOADER_STEM_PATH} pathLength={1} />
        <path className="launch-leaf" d={LOADER_LEAF_PATH} pathLength={1} />
        <g className="launch-bud">
          <path className="launch-bud-l" d={budL?.d} pathLength={1} />
          <path className="launch-bud-r" d={budR?.d} pathLength={1} />
          <path className="launch-bud-in" d={budIn?.d} pathLength={1} />
          <path className="launch-bud-in" d={budIn2?.d} pathLength={1} />
        </g>
        <path className="launch-open-rose" d={SPIRAL_ROSE_PATH} pathLength={1} />
        <path className="launch-stem-glow" d={launchRose.stemGlow} pathLength={1} />
        <g className="launch-petal-wrap">
          <path className="launch-petal" d={launchRose.petal} pathLength={1} />
        </g>
      </svg>
    </div>
  )
}
