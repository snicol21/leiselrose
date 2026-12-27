export const SURFACE_TRANSITION_MS = 200

export function prefersReducedMotion(
  media: Pick<MediaQueryList, 'matches'> | null | undefined = typeof window === 'undefined'
    ? null
    : window.matchMedia('(prefers-reduced-motion: reduce)'),
): boolean {
  return Boolean(media?.matches)
}

export function surfaceExitDelayMs(reducedMotion: boolean, durationMs = SURFACE_TRANSITION_MS): number {
  return reducedMotion ? 0 : durationMs
}

export function lookbookFilterPanelState(open: boolean) {
  return {
    expanded: open,
    hidden: !open,
    inert: !open,
  }
}

export function disclosureClassName(open: boolean, extra = ''): string {
  return `studio-disclosure${open ? ' is-open' : ''}${extra ? ` ${extra}` : ''}`
}

export function presenceClassName(base: string, open: boolean, exiting: boolean): string {
  return `${base}${open ? ' is-open' : ''}${exiting ? ' is-leaving' : ''}`
}
