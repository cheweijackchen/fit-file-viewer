import { describe, expect, it } from 'vitest'
import {
  ASCENT_TRANSITION_MS,
  ascentTransitionProgress,
  ascentTransitionState,
  hasAscentTransition,
} from './elevationAscentTransition'

describe('ascentTransitionProgress', () => {
  it('stays 0 until the walk ends, then runs over 1.2 s and holds at 1', () => {
    expect(ascentTransitionProgress(0, 10000, 20000)).toBe(0)
    expect(ascentTransitionProgress(10000, 10000, 20000)).toBe(0)
    expect(ascentTransitionProgress(10000 + (ASCENT_TRANSITION_MS / 2), 10000, 20000)).toBeCloseTo(0.5)
    expect(ascentTransitionProgress(10000 + ASCENT_TRANSITION_MS, 10000, 20000)).toBe(1)
    expect(ascentTransitionProgress(20000, 10000, 20000)).toBe(1)
  })

  it('squeezes into a short outro and still ends at the video end', () => {
    expect(ascentTransitionProgress(10500, 10000, 10500)).toBe(1)
    expect(ascentTransitionProgress(10250, 10000, 10500)).toBeCloseTo(0.5)
  })
})

describe('ascentTransitionState', () => {
  it('is the plain elevation state at t = 0', () => {
    const s = ascentTransitionState(0)
    expect(s.elevation).toEqual({
      shift: 0,
      alpha: 1 
    })
    expect(s.count.alpha).toBe(0)
    expect(s.arrow.alpha).toBe(0)
    expect(s.labelAlpha).toBe(0)
    expect(s.sweep.alpha).toBe(0)
  })

  it('is exactly the total ascent, with the arrow and label in place, at t = 1', () => {
    const s = ascentTransitionState(1)
    expect(s.elevation.alpha).toBe(0)
    expect(s.count.factor).toBe(1)
    expect(s.count.alpha).toBe(1)
    expect(s.count.shift).toBe(0)
    expect(s.arrow.rise).toBeCloseTo(0)
    expect(s.arrow.alpha).toBe(1)
    expect(s.labelAlpha).toBe(1)
    expect(s.sweep.alpha).toBe(0)
  })

  it('counts up past the total by at most 5 % and settles back', () => {
    const factors = Array.from({ length: 101 }, (_, i) => ascentTransitionState(i / 100).count.factor)
    expect(Math.min(...factors)).toBe(0)
    expect(Math.max(...factors)).toBeGreaterThan(1)
    expect(Math.max(...factors)).toBeLessThanOrEqual(1.05)
    expect(factors[100]).toBe(1)
    const peakAt = factors.indexOf(Math.max(...factors))
    expect(factors[peakAt + 1]).toBeLessThanOrEqual(factors[peakAt])
    expect(factors[95]).toBeLessThan(factors[peakAt])
  })

  it('drops the elevation out first, then brings the arrow, number and sweep in', () => {
    expect(ascentTransitionState(0.25).elevation.alpha).toBe(0)
    expect(ascentTransitionState(0.25).elevation.shift).toBe(1)
    // The arrow lands where the old number was, so it waits until that number has mostly dropped out.
    for (const t of [0, 0.05, 0.1, 0.15, 0.19]) {
      expect(ascentTransitionState(t).arrow.alpha).toBe(0)
    }
    expect(ascentTransitionState(0.2).elevation.alpha).toBeLessThan(0.25)
    expect(ascentTransitionState(0.25).arrow.alpha).toBeGreaterThan(0)
    expect(ascentTransitionState(0.15).count.alpha).toBe(0)
    const mid = ascentTransitionState(0.6)
    expect(mid.sweep.alpha).toBe(1)
    expect(mid.sweep.position).toBeGreaterThan(0)
    expect(mid.sweep.position).toBeLessThanOrEqual(1)
  })

  it('moves the sweep together with the count', () => {
    for (const t of [0.35, 0.5, 0.7, 0.85]) {
      const s = ascentTransitionState(t)
      expect(s.sweep.position).toBeCloseTo(Math.min(1, s.count.factor))
    }
  })
})

describe('hasAscentTransition', () => {
  it('needs a positive total', () => {
    expect(hasAscentTransition(300)).toBe(true)
    expect(hasAscentTransition(0)).toBe(false)
    expect(hasAscentTransition(-5)).toBe(false)
    expect(hasAscentTransition(undefined)).toBe(false)
    expect(hasAscentTransition(Number.NaN)).toBe(false)
  })
})
