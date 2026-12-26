export const FLOATING_BACK_STACK_KEY = 'lr-floating-back-stack'

const ALWAYS_HIDDEN_PATHS = new Set([
  '/',
  '/studio',
  '/studio/activity',
  '/studio/sets',
  '/studio/clients',
  '/studio/admins',
  '/studio/appointments',
  '/studio/sms',
])

const HISTORY_DEPENDENT_PATHS = new Set(['/lookbook', '/my-nails'])

export function normalizePathname(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path.startsWith('/') ? path : `/${path}`
}

const STUDIO_PAGES_WITH_BACK_LINK = [
  /^\/studio\/sets\/new$/,
  /^\/studio\/sets\/[^/]+$/,
  /^\/studio\/clients\/[^/]+$/,
  /^\/studio\/clients\/[^/]+\/preview$/,
]

export function shouldShowFloatingBack(
  pathname: string,
  stack: readonly string[] = [],
): boolean {
  const path = normalizePathname(pathname)
  if (ALWAYS_HIDDEN_PATHS.has(path)) return false
  if (STUDIO_PAGES_WITH_BACK_LINK.some((pattern) => pattern.test(path))) return false
  if (HISTORY_DEPENDENT_PATHS.has(path)) {
    return previousDistinctPath(stack, path) !== null
  }
  return true
}

export function parentRouteForPath(pathname: string): string {
  const path = normalizePathname(pathname)
  if (path.startsWith('/sets/')) return '/lookbook'
  if (path.startsWith('/lookbook/')) return '/lookbook'
  if (path === '/studio/sets/new' || path.startsWith('/studio/sets/')) return '/studio/sets'
  if (path.endsWith('/preview') && path.startsWith('/studio/clients/')) {
    return path.replace(/\/preview$/, '')
  }
  if (path.startsWith('/studio/clients/')) return '/studio/clients'
  if (path.startsWith('/studio/')) return '/studio'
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

export function dedupeNavStack(stack: readonly string[]): string[] {
  const next: string[] = []
  for (const entry of stack) {
    const path = normalizePathname(entry)
    if (!path) continue
    if (next[next.length - 1] === path) continue
    next.push(path)
  }
  return next
}

export function sanitizeNavStack(stack: readonly string[], currentPath: string): string[] {
  const current = normalizePathname(currentPath)
  const next = dedupeNavStack(stack)
  while (next.length && next[next.length - 1] === current) next.pop()
  return next
}

export function previousDistinctPath(stack: readonly string[], currentPath: string): string | null {
  const current = normalizePathname(currentPath)
  const clean = sanitizeNavStack(stack, current)
  for (let index = clean.length - 1; index >= 0; index -= 1) {
    if (clean[index] !== current) return clean[index] || null
  }
  return null
}

export function resolveBackTarget(stack: readonly string[], currentPath: string): string {
  const current = normalizePathname(currentPath)
  const previous = previousDistinctPath(stack, current)
  if (previous && previous !== current) return previous
  const parent = parentRouteForPath(current)
  return parent === current ? '/' : parent
}

export function recordNavPush(stack: readonly string[], fromPath: string): string[] {
  const path = normalizePathname(fromPath)
  const next = dedupeNavStack(stack)
  if (next[next.length - 1] === path) return next
  return [...next, path]
}

export function recordNavPop(stack: readonly string[], nextPath: string): string[] {
  return sanitizeNavStack(stack, nextPath)
}
