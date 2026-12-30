import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const FRONTEND = path.join(ROOT, 'src/app/(frontend)')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('notFound HTTP status', () => {
  it('keeps loading UI off unmatched and ancestor segments that wrap notFound routes', () => {
    expect(existsSync(path.join(FRONTEND, 'loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, '[...unmatched]/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'lookbook/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'studio/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'studio/sets/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'studio/clients/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'studio/clients/[id]/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, '(home)/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'lookbook/(index)/loading.tsx'))).toBe(false)
    expect(existsSync(path.join(FRONTEND, 'studio/(index)/loading.tsx'))).toBe(false)
  })

  it('checks missing resources in layouts that sit outside each route loading boundary', () => {
    expect(read('src/app/(frontend)/lookbook/[id]/layout.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/sets/[id]/layout.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/receipt/[shareToken]/layout.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/studio/sets/[id]/layout.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/studio/clients/[id]/layout.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/[...unmatched]/page.tsx')).toContain('notFound()')
    expect(read('src/app/(frontend)/not-found.tsx')).toContain('Oops, this one chipped')
  })
})
