import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const EDIT_SET = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
const LOG_SET = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const GRID = readFileSync(path.join(ROOT, 'src/components/SetPhotoGrid.tsx'), 'utf8')
const CSS = readFileSync(path.join(ROOT, 'src/components/SetPhotoGrid.module.css'), 'utf8')

function cssBlock(css: string, selector: string) {
  const match = css.match(new RegExp(`${selector.replace('.', '\\.')} \\{([\\s\\S]*?)\\n\\}`))
  return match?.[1] ?? ''
}

describe('studio set photo grid', () => {
  it('shows each edit-set photo once in the shared photo grid', () => {
    expect(EDIT_SET).not.toContain('LookbookPhotos')
    expect(EDIT_SET).toContain('<SetPhotoGrid')
    expect(LOG_SET).toContain('<SetPhotoGrid')
    expect(EDIT_SET).not.toContain('\u2014')
    expect(GRID).not.toContain('\u2014')
    expect(CSS).not.toContain('\u2014')
  })

  it('puts cover, drag, frame, and delete controls on each photo card', () => {
    expect(GRID).toContain('className={styles.coverBadge}>Cover</span>')
    expect(GRID).toContain('Set as cover')
    expect(GRID).toContain('Frame photo')
    expect(GRID).toContain('Delete photo')
    expect(GRID).toContain('Reorder photo')
    expect(GRID).toContain('onHandleKeyDown')
    expect(cssBlock(CSS, '.handle')).toContain('touch-action: none;')
    expect(cssBlock(CSS, '.tile')).not.toContain('touch-action: none;')
    expect(cssBlock(CSS, '.photoButton')).not.toContain('touch-action: none;')
    expect(cssBlock(CSS, '.gridDragging')).not.toContain('touch-action: none;')
  })
})
