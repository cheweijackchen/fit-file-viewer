import { describe, expect, it } from 'vitest'
import { getDistanceTicks } from './distanceTicks'

describe('getDistanceTicks', () => {
  it('uses the preferred interval for short tracks', () => {
    expect(getDistanceTicks(3500)).toEqual([0, 1000, 2000, 3000])
  })

  it('caps the tick count and uses a 1/2/5 interval for huge distances', () => {
    const ticks = getDistanceTicks(50_000_000)
    expect(ticks.length).toBeLessThanOrEqual(21)
    expect([1, 2, 5]).toContain(ticks[1] / (10 ** Math.floor(Math.log10(ticks[1]))))
  })

  it('returns no ticks for invalid input', () => {
    expect(getDistanceTicks(NaN)).toEqual([])
    expect(getDistanceTicks(Infinity)).toEqual([])
  })
})
