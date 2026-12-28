export const LOOKBOOK_PHOTO_REQUIRED_HINT = 'Add a photo first'
export const LOOKBOOK_TOGGLE_ERROR = 'Could not update Lookbook.'

export function lookbookToggleLabel(featuredInLookbook: boolean): string {
  return featuredInLookbook ? 'In Lookbook' : 'Add to Lookbook'
}

export function canEnableLookbook(photoCount: number): boolean {
  return photoCount > 0
}

export function lookbookToggleDisabled(opts: {
  featuredInLookbook: boolean
  photoCount: number
  pending?: boolean
}): boolean {
  if (opts.pending) return true
  return !opts.featuredInLookbook && !canEnableLookbook(opts.photoCount)
}

export function lookbookToggleShowsPhotoHint(opts: {
  featuredInLookbook: boolean
  photoCount: number
}): boolean {
  return !opts.featuredInLookbook && !canEnableLookbook(opts.photoCount)
}

export function lookbookTogglePatch(featuredInLookbook: boolean): { featuredInLookbook: boolean } {
  return { featuredInLookbook }
}

export function lookbookPhotoRequiredError(featuredInLookbook: boolean, photoCount: number): string | null {
  if (featuredInLookbook && !canEnableLookbook(photoCount)) return LOOKBOOK_PHOTO_REQUIRED_HINT
  return null
}
