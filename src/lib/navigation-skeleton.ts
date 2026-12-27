export const NAVIGATION_SKELETON_SHOW_DELAY_MS = 180
export const NAVIGATION_SKELETON_RECOVER_MS = 8000

export function shouldRevealNavigationSkeleton(opts: {
  startHref: string
  currentHref: string
}): boolean {
  return Boolean(opts.startHref) && opts.startHref === opts.currentHref
}
