import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import {
  LOOKBOOK_PHOTO_REQUIRED_HINT,
  canEnableLookbook,
  lookbookPhotoRequiredError,
  lookbookToggleDisabled,
  lookbookToggleLabel,
  lookbookTogglePatch,
  lookbookToggleShowsPhotoHint,
} from '../../src/lib/studio-lookbook'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

const { StudioLookbookToggle } = await import('../../src/components/StudioLookbookToggle')

const ROOT = path.resolve(__dirname, '../..')
const TOGGLE = readFileSync(path.join(ROOT, 'src/components/StudioLookbookToggle.tsx'), 'utf8')
const ROUTE = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/studio/sets/[id]/route.ts'), 'utf8')
const HISTORY = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/clients/[id]/(history)/page.tsx'), 'utf8')
const HISTORY_CARD = readFileSync(path.join(ROOT, 'src/components/StudioClientSetCard.tsx'), 'utf8')
const BROWSER = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.tsx'), 'utf8')
const EDIT_SET = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
const LOG_SET = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const VISIBILITY = readFileSync(path.join(ROOT, 'src/components/StudioSetVisibilityFields.tsx'), 'utf8')
const REVALIDATE = readFileSync(path.join(ROOT, 'src/lib/revalidate.ts'), 'utf8')
const ROW_CSS = readFileSync(path.join(ROOT, 'src/components/StudioSetUx.module.css'), 'utf8')

function renderToggle(featuredInLookbook: boolean, photoCount: number) {
  return renderToStaticMarkup(
    createElement(StudioLookbookToggle, {
      setId: 12,
      featuredInLookbook,
      photoCount,
    }),
  )
}

describe('studio lookbook toggle logic', () => {
  it('requires a photo before turning Lookbook on and still allows turning it off', () => {
    expect(canEnableLookbook(0)).toBe(false)
    expect(canEnableLookbook(1)).toBe(true)
    expect(lookbookToggleDisabled({ featuredInLookbook: false, photoCount: 0 })).toBe(true)
    expect(lookbookToggleDisabled({ featuredInLookbook: true, photoCount: 0 })).toBe(false)
    expect(lookbookToggleDisabled({ featuredInLookbook: false, photoCount: 2 })).toBe(false)
    expect(lookbookToggleDisabled({ featuredInLookbook: true, photoCount: 2, pending: true })).toBe(true)
    expect(lookbookToggleShowsPhotoHint({ featuredInLookbook: false, photoCount: 0 })).toBe(true)
    expect(lookbookToggleShowsPhotoHint({ featuredInLookbook: true, photoCount: 0 })).toBe(false)
    expect(lookbookPhotoRequiredError(true, 0)).toBe(LOOKBOOK_PHOTO_REQUIRED_HINT)
    expect(lookbookPhotoRequiredError(false, 0)).toBeNull()
    expect(lookbookPhotoRequiredError(true, 1)).toBeNull()
  })

  it('uses Add to Lookbook when off, In Lookbook when on, and a partial PATCH payload', () => {
    expect(lookbookToggleLabel(false)).toBe('Add to Lookbook')
    expect(lookbookToggleLabel(true)).toBe('In Lookbook')
    expect(lookbookTogglePatch(true)).toEqual({ featuredInLookbook: true })
    expect(lookbookTogglePatch(false)).toEqual({ featuredInLookbook: false })
    expect(Object.keys(lookbookTogglePatch(true))).toEqual(['featuredInLookbook'])
  })

  it('renders the off, on, and photo-required states with aria-pressed', () => {
    const off = renderToggle(false, 2)
    expect(off).toContain('Add to Lookbook')
    expect(off).toContain('aria-pressed="false"')
    expect(off).not.toContain('Add a photo first')
    expect(off).not.toContain('disabled')

    const on = renderToggle(true, 2)
    expect(on).toContain('In Lookbook')
    expect(on).toContain('aria-pressed="true"')
    expect(on).toContain('Remove from Lookbook')

    const blocked = renderToggle(false, 0)
    expect(blocked).toContain('Add to Lookbook')
    expect(blocked).toContain('Add a photo first')
    expect(blocked).toContain('disabled')

    const stranded = renderToggle(true, 0)
    expect(stranded).toContain('In Lookbook')
    expect(stranded).not.toContain('Add a photo first')
    expect(stranded).not.toContain('disabled=""')
    expect(TOGGLE).toContain('stopPropagation')
    expect(TOGGLE).toContain("method: 'PATCH'")
    expect(TOGGLE).toContain('lookbookTogglePatch')
    expect(TOGGLE).toContain('aria-busy')
    expect(TOGGLE).not.toContain('\u2014')
  })

  it('keeps the lookbook-only PATCH staff-gated, photo-checked, and revalidated', () => {
    expect(ROUTE).toContain('requireStaffNailSet')
    expect(ROUTE).toContain('isLookbookOnlyPatch')
    expect(ROUTE).toContain('parseLookbookOnlyPatch')
    expect(ROUTE).toContain('lookbookPhotoRequiredError')
    expect(ROUTE).toContain('revalidateStudioPaths')
    expect(REVALIDATE).toContain("revalidatePath('/')")
    expect(REVALIDATE).toContain("revalidatePath('/lookbook')")
    expect(REVALIDATE).toContain("revalidatePath('/studio/sets')")
    expect(REVALIDATE).toContain("revalidatePath('/studio/clients/[id]', 'page')")
    expect(ROUTE).not.toContain('\u2014')
  })

  it('wires the quick toggle into client history and studio set cards', () => {
    expect(HISTORY).toContain('StudioClientSetCard')
    expect(HISTORY_CARD).toContain('StudioLookbookToggle')
    expect(HISTORY).not.toContain('tag is-highlight')
    expect(BROWSER).toContain('StudioLookbookToggle')
    expect(BROWSER).toContain('setLocalSets')
    expect(ROW_CSS).toContain('.lookbookControl')
    expect(ROW_CSS).toMatch(/\.lookbookControl[\s\S]*?pointer-events: auto;/)
    expect(HISTORY).not.toContain('\u2014')
  })

  it('places the visibility row directly below Photos on create and edit forms', () => {
    expect(VISIBILITY).toContain('Visibility')
    expect(VISIBILITY).toContain('Featured in Lookbook')
    expect(VISIBILITY).toContain("Leisel&apos;s pick")
    expect(EDIT_SET.indexOf('<h2>Photos</h2>')).toBeLessThan(EDIT_SET.indexOf('<StudioSetVisibilityFields'))
    expect(EDIT_SET.indexOf('<StudioSetVisibilityFields')).toBeLessThan(EDIT_SET.indexOf('<h2>Set details</h2>'))
    expect(EDIT_SET).toContain('featuredInLookbook,')
    expect(EDIT_SET).toContain('leiselsPick,')
    expect(EDIT_SET).not.toContain('Feature in Lookbook')
    expect(LOG_SET.indexOf('Photos & clips')).toBeLessThan(LOG_SET.indexOf('<StudioSetVisibilityFields'))
    expect(LOG_SET.indexOf('<StudioSetVisibilityFields')).toBeLessThan(LOG_SET.indexOf('htmlFor="clientId"'))
    expect(LOG_SET).not.toContain('Feature in Lookbook')
    expect(VISIBILITY).toContain('name="featuredInLookbook"')
    expect(VISIBILITY).toContain('name="leiselsPick"')
    expect(EDIT_SET).not.toContain('\u2014')
    expect(LOG_SET).not.toContain('\u2014')
    expect(VISIBILITY).not.toContain('\u2014')
  })
})
