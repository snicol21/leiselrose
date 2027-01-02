import { describe, expect, it } from 'vitest'
import {
  swipeLocksHorizontal,
  swipeOffsetPx,
  swipeShouldCommit,
  swipeShouldOpen,
  swipeStartsOnEdge,
} from '../../src/lib/studio-quick-action'
import { earningsBarScale, earningsCountCents, earningsMoneyLabel } from '../../src/lib/earnings-motion'
import { formatDisplayMoney } from '../../src/lib/analytics'

describe('studio swipe helpers', () => {
  it('ignores edge starts and locks to the dominant axis', () => {
    expect(swipeStartsOnEdge(12)).toBe(true)
    expect(swipeStartsOnEdge(80)).toBe(false)
    expect(swipeLocksHorizontal(4, 3)).toBeNull()
    expect(swipeLocksHorizontal(-24, 6)).toBe(true)
    expect(swipeLocksHorizontal(-6, 24)).toBe(false)
  })

  it('clamps swipe offset and opens or commits from the travel ratio', () => {
    expect(swipeOffsetPx(-40, 184)).toBe(-40)
    expect(swipeOffsetPx(-400, 184)).toBe(-184)
    expect(swipeOffsetPx(20, 184)).toBe(0)
    expect(swipeShouldOpen(-80, 184)).toBe(true)
    expect(swipeShouldOpen(-20, 184)).toBe(false)
    expect(swipeShouldCommit(-140, 184)).toBe(true)
  })
})

describe('earnings count-up helpers', () => {
  it('starts at zero, eases out, and ends on the exact cent value', () => {
    expect(earningsCountCents(12500, 0)).toBe(0)
    expect(earningsCountCents(12500, 600)).toBe(12500)
    expect(earningsCountCents(12500, 300)).toBeGreaterThan(0)
    expect(earningsCountCents(12500, 300)).toBeLessThan(12500)
    expect(earningsMoneyLabel(12500)).toBe(formatDisplayMoney(12500) || 'None')
    expect(earningsMoneyLabel(0)).toBe('None')
    expect(earningsMoneyLabel(0, false)).toBe('$0')
  })

  it('scales chart bars against the month peak', () => {
    expect(earningsBarScale(50, 100)).toBe(0.5)
    expect(earningsBarScale(0, 100)).toBe(0)
    expect(earningsBarScale(20, 0)).toBe(0)
  })
})
