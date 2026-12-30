
const PREVIEW_IMAGE_PATH = /\/(?:opengraph-image|twitter-image)(?:-[a-z0-9]{6})?$/

export function isPreviewImagePath(pathname: string): boolean {
  return PREVIEW_IMAGE_PATH.test(pathname)
}
