import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { NailSets } from '../../src/collections/NailSets'
import {
  normalizeNailSetWriteData,
  normalizeSetTitle,
  normalizeTagValues,
} from '../../src/lib/normalize-set-text'

const ROOT = path.resolve(__dirname, '../..')

async function runNailSetBeforeValidate(
  data: Record<string, unknown>,
  operation: 'create' | 'update',
): Promise<Record<string, unknown>> {
  const hooks = NailSets.hooks?.beforeValidate ?? []
  expect(hooks.length).toBeGreaterThan(0)

  let current = data
  for (const hook of hooks) {
    const next = await hook({
      data: current,
      operation,
      req: {} as never,
      originalDoc: operation === 'update' ? ({ id: 1, title: 'Old title' } as never) : undefined,
      collection: NailSets as never,
      context: {},
    })
    if (next && typeof next === 'object') current = next as Record<string, unknown>
  }
  return current
}

describe('normalizeSetTitle', () => {
  it('converts ALL CAPS titles to sentence case and restores proper terms', () => {
    expect(normalizeSetTitle('PINK FRENCH')).toBe('Pink french')
    expect(normalizeSetTitle('CHROME POLKA DOT')).toBe('Chrome polka dot')
  })

  it('converts Title Case titles to sentence case and restores proper terms', () => {
    expect(normalizeSetTitle('Pink Floral French')).toBe('Pink floral french')
    expect(normalizeSetTitle('Soft Neutral Gel-X')).toBe('Soft neutral Gel-X')
  })

  it('preserves intentional mixed case and capitalizes a leading lowercase letter', () => {
    expect(normalizeSetTitle('Cute Coraline nails')).toBe('Cute Coraline nails')
    expect(normalizeSetTitle('pink Coraline set')).toBe('Pink Coraline set')
    expect(normalizeSetTitle('baby blue cat eye')).toBe('Baby blue cat eye')
  })

  it('trims and collapses internal whitespace', () => {
    expect(normalizeSetTitle('  fall  leaves   french ')).toBe('Fall leaves french')
    expect(normalizeSetTitle('   ')).toBe('')
    expect(normalizeSetTitle('')).toBe('')
  })

  it('restores acronyms wherever they appear and keeps holiday words in sentence case', () => {
    expect(normalizeSetTitle('3d')).toBe('3D')
    expect(normalizeSetTitle('y2k')).toBe('Y2K')
    expect(normalizeSetTitle('gel-x')).toBe('Gel-X')
    expect(normalizeSetTitle('christmas')).toBe('Christmas')
    expect(normalizeSetTitle('halloween')).toBe('Halloween')
    expect(normalizeSetTitle("valentine's")).toBe("Valentine's")
    expect(normalizeSetTitle("new year's")).toBe("New year's")
    expect(normalizeSetTitle('biab overlay')).toBe('BIAB overlay')
    expect(normalizeSetTitle('easter pastels')).toBe('Easter pastels')
    expect(normalizeSetTitle('soft christmas chrome')).toBe('Soft christmas chrome')
    expect(normalizeSetTitle('PINK CHRISTMAS')).toBe('Pink christmas')
    expect(normalizeSetTitle('thanksgiving chrome')).toBe('Thanksgiving chrome')
    expect(normalizeSetTitle('4th of july tips')).toBe('4th of july tips')
  })
})

describe('normalizeTagValues', () => {
  it('trims, lowercases, and deduplicates studio tags', () => {
    expect(normalizeTagValues([' French ', 'french', 'CHROME', '', '  '])).toEqual(['french', 'chrome'])
  })

  it('trims, lowercases, and deduplicates color and vibe tag rows', () => {
    expect(
      normalizeTagValues([
        { tag: 'Hot Pink' },
        { tag: 'hot pink' },
        { tag: '  Soft   Glam ' },
        { tag: '   ' },
        { tag: 'soft glam' },
      ]),
    ).toEqual([{ tag: 'hot pink' }, { tag: 'soft glam' }])
  })

  it('keeps first-seen order and preserves existing row ids', () => {
    expect(
      normalizeTagValues([
        { id: 'row-1', tag: 'Baby  Blue' },
        { id: 'row-2', tag: 'baby blue' },
        { id: 'row-3', tag: 'Chrome' },
      ]),
    ).toEqual([
      { id: 'row-1', tag: 'baby blue' },
      { id: 'row-3', tag: 'chrome' },
    ])
  })
})

describe('NailSets save normalization', () => {
  it('normalizes title and tags on create', async () => {
    const created = await runNailSetBeforeValidate(
      {
        title: 'PINK FRENCH',
        tags: ['French', 'french', 'Chrome'],
        colorTags: [{ tag: 'Hot Pink' }, { tag: 'hot pink' }, { tag: '  ' }],
        vibeTags: [{ tag: ' Soft Glam ' }, { tag: 'soft glam' }],
      },
      'create',
    )

    expect(created.title).toBe('Pink french')
    expect(created.tags).toEqual(['french', 'chrome'])
    expect(created.colorTags).toEqual([{ tag: 'hot pink' }])
    expect(created.vibeTags).toEqual([{ tag: 'soft glam' }])
  })

  it('normalizes title and tags on update without touching omitted fields', async () => {
    const updated = await runNailSetBeforeValidate(
      {
        title: '  fall  leaves   french ',
        colorTags: [{ id: 'keep-me', tag: 'Baby Blue' }, { tag: 'baby blue' }],
      },
      'update',
    )

    expect(updated.title).toBe('Fall leaves french')
    expect(updated.colorTags).toEqual([{ id: 'keep-me', tag: 'baby blue' }])
    expect(updated).not.toHaveProperty('tags')
    expect(updated).not.toHaveProperty('vibeTags')
  })

  it('applies the same write helper used by the collection hook', () => {
    expect(
      normalizeNailSetWriteData({
        title: 'Soft Neutral Gel-X',
        vibeTags: [{ tag: 'Glossy' }],
      }),
    ).toEqual({
      title: 'Soft neutral Gel-X',
      vibeTags: [{ tag: 'glossy' }],
    })
  })

  it('asks Studio title inputs to start in sentence case on mobile keyboards', () => {
    const logSet = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
    const editSet = readFileSync(path.join(ROOT, 'src/components/EditSetForm.tsx'), 'utf8')
    expect(logSet).toContain('autoCapitalize="sentences"')
    expect(editSet).toContain('autoCapitalize="sentences"')
  })
})
