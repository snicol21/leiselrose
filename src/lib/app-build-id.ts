import { readFileSync } from 'node:fs'
import path from 'node:path'
import { canOverrideAppBuildId, sanitizeAppBuildId } from './app-build'

function readNextBuildId(): string {
  try {
    return sanitizeAppBuildId(readFileSync(path.join(process.cwd(), '.next/BUILD_ID'), 'utf8'))
  } catch {
    return ''
  }
}

export function resolveAppBuildId(override?: string | null): string {
  if (canOverrideAppBuildId(process.env.VERCEL_ENV)) {
    const requested = sanitizeAppBuildId(override)
    if (requested) return requested
  }
  return (
    sanitizeAppBuildId(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA) ||
    sanitizeAppBuildId(process.env.VERCEL_GIT_COMMIT_SHA) ||
    sanitizeAppBuildId(process.env.NEXT_BUILD_ID) ||
    readNextBuildId() ||
    'dev'
  )
}
