import { describe, expect, it } from 'vitest'
import { nearestIndex, shortestTarget } from './angle'

describe('shortestTarget', () => {
  it('takes the short way across the wrap', () => {
    const step = (Math.PI * 2) / 6
    expect(shortestTarget(5 * step, 0)).toBeCloseTo(6 * step) // 5 → 0 goes forward one step
    expect(shortestTarget(0, 5 * step)).toBeCloseTo(-step) // 0 → 5 goes back one step
  })
  it('is a no-op when already there', () => expect(shortestTarget(1.2, 1.2)).toBeCloseTo(1.2))
})

describe('nearestIndex', () => {
  const step = (Math.PI * 2) / 6
  it('rounds to the closest slot', () => {
    expect(nearestIndex(0.4 * step, 6)).toBe(0)
    expect(nearestIndex(0.6 * step, 6)).toBe(1)
  })
  it('wraps negative and large rotations', () => {
    expect(nearestIndex(-step, 6)).toBe(5)
    expect(nearestIndex(7 * step, 6)).toBe(1)
  })
})
