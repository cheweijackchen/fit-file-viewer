import { describe, expect, it } from 'vitest'
import { resolveSwipe } from './swipe'

const SLOW = {
  durationMs: 1000,
  width: 400,
  hasPrevious: true,
  hasNext: true,
}

describe('resolveSwipe', () => {
  it('turns the page past a quarter of the width, against the finger', () => {
    expect(resolveSwipe({
      ...SLOW,
      deltaX: -120,
    })).toBe('next')
    expect(resolveSwipe({
      ...SLOW,
      deltaX: 120,
    })).toBe('previous')
  })

  it('goes back after a short slow drag, but not after a flick', () => {
    expect(resolveSwipe({
      ...SLOW,
      deltaX: -60,
    })).toBeNull()
    expect(resolveSwipe({
      ...SLOW,
      durationMs: 80,
      deltaX: -60,
    })).toBe('next')
  })

  it('stays at either end', () => {
    expect(resolveSwipe({
      ...SLOW,
      deltaX: -300,
      hasNext: false,
    })).toBeNull()
    expect(resolveSwipe({
      ...SLOW,
      deltaX: 300,
      hasPrevious: false,
    })).toBeNull()
  })
})
