'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  DEFAULT_ALT_DIVIDER,
  HEADING_DIVIDER_QUERY,
  HEADING_DIVIDER_VIEWBOX,
  RIBBON_KNOT_PATH,
  RIBBON_LEFT_LOOP_PATH,
  RIBBON_LEFT_TAIL_CURL_PATH,
  RIBBON_LEFT_TAIL_PATH,
  RIBBON_RIGHT_LOOP_PATH,
  RIBBON_RIGHT_TAIL_CURL_PATH,
  RIBBON_RIGHT_TAIL_PATH,
  STITCH_BUD_PATH,
  STITCH_PATHS,
  SWASH_LEAF_PATHS,
  SWASH_PATH,
  parseDividerCandidate,
  type DividerCandidate,
  type HeadingDividerVariant,
} from '@/lib/heading-divider'
import { VINE_LEAF_PATHS, VINE_ROSE_PATH, VINE_STEM_PATH } from '@/lib/rose-draw'
import { RoseDrawSvg, RoseStroke, useRoseDrawOnView } from './RoseDraw'

function VineStrokes() {
  return (
    <>
      <RoseStroke d={VINE_STEM_PATH} width={1.4} delay={0} duration={720} />
      <RoseStroke d={VINE_LEAF_PATHS[0]} width={1.3} delay={420} duration={360} />
      <RoseStroke d={VINE_LEAF_PATHS[1]} width={1.3} delay={560} duration={360} />
      <RoseStroke d={VINE_LEAF_PATHS[2]} width={1.3} delay={700} duration={360} />
      <RoseStroke d={VINE_ROSE_PATH} width={1.35} delay={980} duration={620} />
    </>
  )
}

function RibbonStrokes() {
  return (
    <>
      <RoseStroke d={RIBBON_LEFT_TAIL_PATH} width={1.4} delay={0} duration={520} />
      <RoseStroke d={RIBBON_LEFT_LOOP_PATH} width={1.35} delay={380} duration={460} />
      <RoseStroke d={RIBBON_RIGHT_LOOP_PATH} width={1.35} delay={620} duration={460} />
      <RoseStroke d={RIBBON_KNOT_PATH} width={1.25} delay={900} duration={220} />
      <RoseStroke d={RIBBON_LEFT_TAIL_CURL_PATH} width={1.35} delay={980} duration={240} />
      <RoseStroke d={RIBBON_RIGHT_TAIL_CURL_PATH} width={1.35} delay={1040} duration={240} />
      <RoseStroke d={RIBBON_RIGHT_TAIL_PATH} width={1.4} delay={1080} duration={520} />
    </>
  )
}

function StitchStrokes() {
  return (
    <>
      {STITCH_PATHS.map((d, index) => (
        <RoseStroke key={d} d={d} width={1.4} delay={index * 55} duration={180} />
      ))}
      <RoseStroke d={STITCH_BUD_PATH} width={1.3} delay={980} duration={620} />
    </>
  )
}

function SwashStrokes() {
  return (
    <>
      <RoseStroke d={SWASH_PATH} width={1.45} delay={0} duration={900} />
      <RoseStroke d={SWASH_LEAF_PATHS[0]} width={1.3} delay={520} duration={360} />
      <RoseStroke d={SWASH_LEAF_PATHS[1]} width={1.3} delay={780} duration={360} />
    </>
  )
}

function AltStrokes({ candidate }: { candidate: DividerCandidate }) {
  if (candidate === 2) return <StitchStrokes />
  if (candidate === 3) return <SwashStrokes />
  return <RibbonStrokes />
}

function RoseDividerDrawInner({
  variant,
  candidate,
}: {
  variant: HeadingDividerVariant
  candidate: DividerCandidate
}) {
  const { ref, phase } = useRoseDrawOnView()
  const drawnCandidate = variant === 'alt' ? candidate : undefined

  return (
    <div
      ref={ref}
      className="rose-vine-divider"
      aria-hidden="true"
      data-divider={variant}
      data-candidate={drawnCandidate}
    >
      <RoseDrawSvg viewBox={HEADING_DIVIDER_VIEWBOX} width="100%" height={44} phase={phase}>
        {variant === 'alt' ? <AltStrokes candidate={candidate} /> : <VineStrokes />}
      </RoseDrawSvg>
    </div>
  )
}

function RoseDividerDrawFromSearch({ variant }: { variant: HeadingDividerVariant }) {
  const searchParams = useSearchParams()
  const candidate = parseDividerCandidate(searchParams.get(HEADING_DIVIDER_QUERY))
  return <RoseDividerDrawInner variant={variant} candidate={candidate} />
}

export function RoseDividerDraw({
  variant,
  candidate = DEFAULT_ALT_DIVIDER,
}: {
  variant: HeadingDividerVariant
  candidate?: DividerCandidate
}) {
  return (
    <Suspense fallback={<RoseDividerDrawInner variant={variant} candidate={candidate} />}>
      <RoseDividerDrawFromSearch variant={variant} />
    </Suspense>
  )
}
