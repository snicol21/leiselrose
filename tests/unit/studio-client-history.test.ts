import { describe, expect, it } from 'vitest'
import {
  clientNailHistory,
  emptyClientNailHistory,
  formatClientNailHistorySummary,
  formatClientSpend,
  groupClientNailHistory,
} from '../../src/lib/studio-client-history'

const peach = {
  id: 11,
  title: 'Peach Glass Almonds',
  completedAt: '2026-12-14T12:00:00.000Z',
  priceCents: 6500,
  tipCents: 1000,
  thumbnailUrl: '/media/peach.png',
  clientId: 1,
}

describe('client nail history aggregation', () => {
  it('returns empty history when a client has no sets', () => {
    expect(clientNailHistory([])).toEqual(emptyClientNailHistory())
    expect(formatClientNailHistorySummary(emptyClientNailHistory())).toBe('No sets yet')
  })

  it('uses completedAt, counts sets, and totals charged cents', () => {
    const history = clientNailHistory([
      peach,
      {
        id: 8,
        title: 'Milk Bath Squares',
        completedAt: '2026-11-02T12:00:00.000Z',
        priceCents: 4000,
        tipCents: 500,
        thumbnailUrl: '/media/milk.png',
        clientId: 1,
      },
      {
        id: 4,
        title: 'Cloud Oval Gel',
        createdAt: '2026-10-20T12:00:00.000Z',
        priceCents: 5500,
        tipCents: 0,
        photos: [{ url: '/media/cloud.png' }],
        clientId: 1,
      },
    ])

    expect(history.setCount).toBe(3)
    expect(history.lastSetAt).toBe('2026-12-14T12:00:00.000Z')
    expect(history.totalCents).toBe(17500)
    expect(history.recentSets.map((set) => set.id)).toEqual([11, 8, 4])
    expect(history.remainingCount).toBe(0)
    expect(formatClientNailHistorySummary(history)).toBe('Last set Dec 14 · 3 sets · $175')
  })

  it('uses singular set copy and omits a zero dollar total', () => {
    const history = clientNailHistory([
      {
        id: 2,
        title: 'Gift set',
        completedAt: '2026-12-01T12:00:00.000Z',
        priceCents: 0,
        thumbnailUrl: '/media/gift.png',
      },
    ])
    expect(formatClientNailHistorySummary(history)).toBe('Last set Dec 1 · 1 set')
    expect(formatClientSpend(0)).toBe('$0')
    expect(formatClientSpend(16050)).toBe('$160.50')
  })

  it('keeps up to 4 newest sets with photos and reports overflow', () => {
    const sets = [1, 2, 3, 4, 5, 6].map((index) => ({
      id: index,
      title: `Set ${index}`,
      completedAt: `2026-12-0${index}T12:00:00.000Z`,
      priceCents: 1000,
      thumbnailUrl: index === 5 ? null : `/media/${index}.png`,
      clientId: 7,
    }))

    const history = clientNailHistory(sets)
    expect(history.setCount).toBe(6)
    expect(history.recentSets.map((set) => set.id)).toEqual([6, 4, 3, 2])
    expect(history.remainingCount).toBe(2)
    expect(history.recentSets[0]).toEqual({
      id: 6,
      title: 'Set 6',
      thumbnailUrl: '/media/6.png',
    })
  })

  it('groups histories by client and ignores unassigned sets', () => {
    const grouped = groupClientNailHistory([
      peach,
      {
        id: 12,
        title: 'Noir Cherry Coffin',
        completedAt: '2026-12-10T12:00:00.000Z',
        priceCents: 8000,
        thumbnailUrl: '/media/cherry.png',
        clientId: 2,
      },
      {
        id: 13,
        title: 'Lookbook only',
        completedAt: '2026-12-12T12:00:00.000Z',
        priceCents: 0,
        thumbnailUrl: '/media/lookbook.png',
        clientId: null,
      },
    ])

    expect(grouped.get(1)?.setCount).toBe(1)
    expect(grouped.get(2)?.totalCents).toBe(8000)
    expect(grouped.has(0)).toBe(false)
    expect([...grouped.keys()]).toEqual([1, 2])
  })
})
