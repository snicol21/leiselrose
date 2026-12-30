import { readdirSync } from 'node:fs'
import path from 'node:path'

export const SKIP_DIRS = new Set([
  '.git',
  '.next',
  'coverage',
  'media',
  'node_modules',
  'playwright-report',
  'test-results',
])

export function walkRepo(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      if (entry.name.startsWith('.') && entry.name !== '.cursor' && entry.name !== '.github') continue
      walkRepo(full, files)
      continue
    }
    if (entry.isFile()) files.push(full)
  }
  return files
}
