export const BACK_TO_TOP_THRESHOLD = 400

export function shouldShowBackToTop(scrollY: number, threshold = BACK_TO_TOP_THRESHOLD): boolean {
  return scrollY > threshold
}

export function prefersReducedMotion(media: Pick<MediaQueryList, 'matches'> | null | undefined): boolean {
  return Boolean(media?.matches)
}
