export const FLOATING_BACK_STACK_KEY = 'lr-floating-back-stack'

export function normalizePathname(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path.startsWith('/') ? path : `/${path}`
}

export function shouldShowFloatingBack(pathname: string): boolean {
  return normalizePathname(pathname) !== '/'
}

export function parentRouteForPath(pathname: string): string {
  const path = normalizePathname(pathname)
  if (path.startsWith('/sets/')) return '/lookbook'
  if (path.startsWith('/studio/')) return '/studio'
  if (path === '/studio') return '/'
  if (path === '/lookbook') return '/'
  if (path === '/my-nails') return '/'
  if (path === '/login') return '/'
  return '/'
}

export function canGoBackInApp(stack: readonly string[]): boolean {
  return stack.length > 0
}

export function readNavStack(storage: Pick<Storage, 'getItem'> | null | undefined): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(FLOATING_BACK_STACK_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0)
  } catch {
    return []
  }
}

export function writeNavStack(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  stack: readonly string[],
): void {
  if (!storage) return
  try {
    storage.setItem(FLOATING_BACK_STACK_KEY, JSON.stringify(stack))
  } catch {
    // Ignore quota or private-mode storage failures.
  }
}

export function recordNavPush(stack: readonly string[], fromPath: string): string[] {
  return [...stack, normalizePathname(fromPath)]
}

export function recordNavPop(stack: readonly string[], nextPath: string): string[] {
  if (!stack.length) return []
  const previous = normalizePathname(stack[stack.length - 1] || '/')
  if (previous === normalizePathname(nextPath)) return stack.slice(0, -1)
  return [...stack]
}
