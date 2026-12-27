import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

describe('PR 63 iOS regression fixes', () => {
  it('hides the skip link with sr-only clipping until keyboard focus', () => {
    expect(css).toContain('.skip-link {')
    expect(css).toContain('clip-path: inset(50%)')
    expect(css).toContain('.skip-link:focus-visible {')
    expect(css).not.toContain('.skip-link:focus,')
    expect(css).not.toContain('transform: translateY(-160%)')
    expect(css).toContain('top: calc(var(--safe-area-top) + 12px)')
  })

  it('plays entrance animations by default and disables them for reduced motion', () => {
    expect(css).toContain('.page-enter {\n  animation: page-enter 320ms var(--ease);')
    expect(css).toContain('.lookbook-photos { animation: page-enter 280ms var(--ease); }')
    expect(css).toContain('animation: page-enter 220ms var(--ease);')
    expect(css).toContain('animation: studio-more-in 180ms var(--ease);')
    expect(css).not.toContain('prefers-reduced-motion: no-preference')
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('keeps the sticky header compositing independent of repeating card buttons', () => {
    expect(css).toContain('.site-header {\n  position: sticky;')
    expect(css).toMatch(/\.site-header \{[\s\S]*?background: transparent;/)
    expect(css).toContain('.card-action,\n.card-edit {')
    expect(css).toContain('background: rgba(11, 10, 12, 0.84);')
    expect(css).toContain('border: 1px solid rgba(255, 255, 255, 0.16);')
  })
})
