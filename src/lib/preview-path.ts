const PREVIEW_IMAGE_PATH = /\/(?:opengraph-image|twitter-image)(?:-[^/?#]+)?(?:$|[/?#])/

export function isPreviewImagePath(pathname: string): boolean {
  return PREVIEW_IMAGE_PATH.test(pathname)
}
