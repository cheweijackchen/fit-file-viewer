import { describe, expect, it } from 'vitest'
import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, phaseProgress, popScale } from './timeline'

describe('easing', () => {
  it.each([easeInOutCubic, easeOutCubic, easeOutBack])('hits endpoints 0 and 1', (fn) => {
    expect(fn(0)).toBeCloseTo(0)
    expect(fn(1)).toBeCloseTo(1)
  })

  it('easeInOutCubic is 0.5 at the middle and clamps input', () => {
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5)
    expect(easeInOutCubic(-1)).toBe(0)
    expect(easeInOutCubic(2)).toBe(1)
  })

  it('easeOutBack overshoots 1', () => {
    expect(easeOutBack(0.7)).toBeGreaterThan(1)
  })
})

describe('phaseProgress / clamp01', () => {
  it('clamps and interpolates', () => {
    expect(phaseProgress(0, 100, 200)).toBe(0)
    expect(phaseProgress(150, 100, 200)).toBe(0.5)
    expect(phaseProgress(300, 100, 200)).toBe(1)
    expect(clamp01(-3)).toBe(0)
  })

  it('handles an empty range', () => {
    expect(phaseProgress(99, 100, 100)).toBe(0)
    expect(phaseProgress(100, 100, 100)).toBe(1)
  })
})

describe('popScale', () => {
  it('starts and ends at 1 and peaks in the middle', () => {
    expect(popScale(0)).toBeCloseTo(1)
    expect(popScale(1)).toBeCloseTo(1)
    expect(popScale(0.5)).toBeCloseTo(1.12)
    expect(popScale(0.5, 1.3)).toBeCloseTo(1.3)
    expect(popScale(0.25)).toBeLessThan(popScale(0.5))
  })
})
