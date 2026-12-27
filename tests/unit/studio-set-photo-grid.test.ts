import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const EDIT_SET = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
const LOG_SET = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const GRID = readFileSync(path.join(ROOT, 'src/components/SetPhotoGrid.tsx'), 'utf8')
const CSS = readFileSync(path.join(ROOT, 'src/components/SetPhotoGrid.module.css'), 'utf8')
const PHOTO_HELP =
  'Tap a photo to adjust crop and zoom. Drag the grip to reorder. Slot 1 is the cover. Short MP4, MOV, or WebM clips from Camera Roll, up to 25 MB each.'

function cssBlock(css: string, selector: string) {
  const match = css.match(new RegExp(`${selector.replace('.', '\\.')} \\{([\\s\\S]*?)\\n\\}`))
  return match?.[1] ?? ''
}

describe('studio set photo grid', () => {
  it('shows each edit-set photo once in the shared photo grid', () => {
    expect(EDIT_SET).not.toContain('LookbookPhotos')
    expect(EDIT_SET).toContain('<SetPhotoGrid')
    expect(LOG_SET).toContain('<SetPhotoGrid')
    expect(EDIT_SET).toContain(PHOTO_HELP)
    expect(LOG_SET).toContain(PHOTO_HELP)
    expect(EDIT_SET).not.toContain('\u2014')
    expect(LOG_SET).not.toContain('\u2014')
    expect(GRID).not.toContain('\u2014')
    expect(CSS).not.toContain('\u2014')
  })

  it('opens crop and zoom from a photo tap and keeps cover, grip, and confirm-to-remove', () => {
    expect(GRID).toContain('className={styles.coverBadge}>Cover</span>')
    expect(GRID).toContain('Adjust crop and zoom for cover photo')
    expect(GRID).toContain('Adjust crop and zoom for photo ${visualIndex + 1}')
    expect(GRID).toContain('onClick={() => setFramingId(item.id)}')
    expect(GRID).toContain('disabled={disabled || Boolean(draggingId)}')
    expect(GRID).toContain('aria-label={`Remove photo ${visualIndex + 1}`}')
    expect(GRID).toContain('onClick={() => setConfirmRemoveId(item.id)}')
    expect(GRID).toContain('Remove this photo?')
    expect(GRID).toContain('Confirm')
    expect(GRID).toContain('Cancel')
    expect(GRID).toContain('onRemove(item.id)')
    expect(GRID).toContain('Reorder photo')
    expect(GRID).toContain('onHandleKeyDown')
    expect(GRID).not.toContain('Set as cover')
    expect(GRID).not.toContain('Frame photo')
    expect(GRID).not.toContain('Delete photo')
    expect(GRID).not.toContain('setAsCover')
    expect(GRID).not.toContain('styles.actions')
    expect(GRID).not.toContain('styles.coverAction')
    expect(CSS).not.toContain('.actions')
    expect(CSS).not.toContain('.coverAction')
    expect(CSS).not.toContain('.actionRow')
    expect(CSS).not.toContain('.deleteAction')
    expect(cssBlock(CSS, '.remove')).toContain('top: 8px;')
    expect(cssBlock(CSS, '.remove')).toContain('right: 8px;')
    expect(cssBlock(CSS, '.remove')).toContain('border-radius: 999px;')
    expect(cssBlock(CSS, '.remove')).toContain('width: 44px;')
    expect(cssBlock(CSS, '.confirm')).toContain('position: absolute;')
    expect(cssBlock(CSS, '.confirm')).toContain('inset: 0;')
    expect(cssBlock(CSS, '.handle')).toContain('touch-action: none;')
    expect(cssBlock(CSS, '.tile')).not.toContain('touch-action: none;')
    expect(cssBlock(CSS, '.photoButton')).not.toContain('touch-action: none;')
    expect(cssBlock(CSS, '.gridDragging')).not.toContain('touch-action: none;')
  })
})
