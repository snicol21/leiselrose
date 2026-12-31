import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const CARD = readFileSync(path.join(ROOT, 'src/components/StudioClientSetCard.tsx'), 'utf8')
const CSS = readFileSync(path.join(ROOT, 'src/components/StudioClientSetCard.module.css'), 'utf8')
const HISTORY = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/clients/[id]/(history)/page.tsx'), 'utf8')
const SKELETON = readFileSync(path.join(ROOT, 'src/components/Skeleton.tsx'), 'utf8')
const SET_DETAIL = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/sets/[id]/page.tsx'), 'utf8')
const CLIENT_VIEW = readFileSync(path.join(ROOT, 'src/components/ClientNailsBoard.tsx'), 'utf8')
const SETS_LIST = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.tsx'), 'utf8')

describe('studio client set card actions', () => {
  it('groups Venmo QR and the Lookbook toggle with a token gap', () => {
    expect(HISTORY).toContain('StudioClientSetCard')
    expect(CARD).toContain('styles.actions')
    expect(CARD).toContain('VenmoQrButton')
    expect(CARD).toContain('StudioLookbookToggle')
    expect(CSS).toContain('--studio-set-card-gap: calc(var(--gutter) / 2)')
    expect(CSS).toContain('flex-wrap: wrap')
    expect(CSS).toContain('gap: var(--studio-set-card-gap)')
    expect(SKELETON).toContain('StudioHistoryTimelineSkeleton')
    expect(SKELETON).toContain('historyCardStyles.actions')
    expect(SET_DETAIL).toContain('studio-set-actions')
    expect(CLIENT_VIEW).not.toContain('VenmoQrButton')
    expect(SETS_LIST).toContain('StudioLookbookToggle')
    expect(CARD).not.toContain('\u2014')
    expect(CSS).not.toContain('\u2014')
  })
})
