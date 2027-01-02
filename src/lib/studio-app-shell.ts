import { isStudioPath } from '@/lib/studio-nav'

export const STUDIO_APP_SHELL_CLASS = 'studio-app-shell'
export const STUDIO_PATHNAME_HEADER = 'x-leisel-pathname'

export function isStudioAppShellPath(pathname: string | null | undefined): boolean {
  return Boolean(pathname && isStudioPath(pathname))
}

export function studioAppShellClassName(pathname: string | null | undefined): string {
  return isStudioAppShellPath(pathname) ? STUDIO_APP_SHELL_CLASS : ''
}

export function isStudioAppShellActive(
  root: { classList?: { contains?: (name: string) => boolean } } | null | undefined = typeof document ===
  'undefined'
    ? null
    : document.documentElement,
): boolean {
  return Boolean(root?.classList?.contains?.(STUDIO_APP_SHELL_CLASS))
}
