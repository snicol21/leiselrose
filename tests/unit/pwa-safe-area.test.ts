import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

describe('PWA first paint chrome', () => {
  it('keeps the document background dark and header offset on a CSS safe-area token', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')

    expect(css).toContain('background-color: #0b0a0c')
    expect(css).toContain('--safe-area-top: env(safe-area-inset-top, 0px)')
    expect(css).toContain('padding-top: var(--safe-area-top)')
    expect(css).toContain('@media (display-mode: standalone) and (orientation: portrait) and (max-width: 767px)')
    expect(css).toContain('--safe-area-top: max(env(safe-area-inset-top, 0px), 59px)')
    expect(layout).toContain("backgroundColor: '#0B0A0C'")
    expect(layout).toContain("viewportFit: 'cover'")
    expect(layout).toContain("themeColor: '#0B0A0C'")
    expect(layout).toContain("statusBarStyle: 'black-translucent'")
  })
})
