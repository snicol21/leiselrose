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
        <path className="launch-stem" d={LOADER_STEM_PATH} strokeWidth={launchRose.strokeWidth} />
        <path className="launch-leaf" d={LOADER_LEAF_PATH} strokeWidth={launchRose.strokeWidth} />
        <g transform="translate(30 41)">
          <g className="launch-bud-l">
            <path d={budL?.d} transform="translate(-30 -41)" strokeWidth={launchRose.strokeWidth} />
          </g>
        </g>
        <g transform="translate(30 41)">
          <g className="launch-bud-r">
            <path d={budR?.d} transform="translate(-30 -41)" strokeWidth={launchRose.strokeWidth} />
          </g>
        </g>
        <path className="launch-bud-in" d={budIn?.d} strokeWidth={launchRose.strokeWidth} />
        <path className="launch-bud-in" d={budIn2?.d} strokeWidth={launchRose.strokeWidth} />
        <g transform="translate(30 30)">
          <g className="launch-open-rose">
            <path
              className="launch-open-rose-path"
              d={SPIRAL_ROSE_PATH}
              transform="translate(-30 -30)"
              strokeWidth={launchRose.strokeWidth}
              pathLength={1}
            />
          </g>
        </g>
        <path
          className="launch-stem-glow"
          d={launchRose.stemGlow}
          strokeWidth={1.7}
          strokeDasharray={`${launchRose.glowDash} ${launchRose.stemGlowLength - launchRose.glowDash}`}
          strokeDashoffset={launchRose.stemGlowLength}
        />
      </svg>
      <span className="launch-petal-wrap" aria-hidden="true">
        <svg viewBox="-1 -5 12 10" width="14.4" height="12" focusable="false">
          <path
            className="launch-petal"
            d={launchRose.petal}
            strokeWidth={launchRose.petalStrokeWidth}
          />
        </svg>
      </span>
    </div>
  )
}
