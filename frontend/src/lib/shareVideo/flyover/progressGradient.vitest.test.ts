import { describe, expect, it } from 'vitest'
import { progressGradient } from './flyoverMap'

describe('progressGradient', () => {
  // MapLibre sizes (and reuses) a line's gradient texture depending on whether the expression is a step. Switching
  // between a plain color and a step at the ends of the route left stale yellow pieces of the previous loop on screen.
  it('is a step expression for every progress, including the ends of the route', () => {
    for (const progress of [0, 0.00001, 0.4, 0.999, 1]) {
      const expression = progressGradient(progress, 'rgb(1, 2, 3)') as unknown[]
      expect(Array.isArray(expression)).toBe(true)
      expect(expression[0]).toBe('step')
      expect(expression[1]).toEqual(['line-progress'])
    }
  })

  it('colors exactly the part before the progress', () => {
    const at = (progress: number) => progressGradient(progress, 'c') as [string, unknown, string, number, string]
    expect(at(0)[3]).toBeLessThanOrEqual(0)
    expect(at(0.5)[3]).toBe(0.5)
    expect(at(1)[3]).toBeGreaterThan(1)
  })
})
