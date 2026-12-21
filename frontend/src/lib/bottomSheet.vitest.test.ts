import { describe, expect, it } from 'vitest'
import { clampSheetOffset, getReleaseVelocity, getSnapOffset, resolveSheetSnap, SHEET_FLICK_VELOCITY } from './bottomSheet'

const TRAVEL = 300

describe('clampSheetOffset', () => {
  it('keeps the offset between half (0) and collapsed (travel)', () => {
    expect(clampSheetOffset(-20, TRAVEL)).toBe(0)
    expect(clampSheetOffset(120, TRAVEL)).toBe(120)
    expect(clampSheetOffset(999, TRAVEL)).toBe(TRAVEL)
  })

  it('collapses the range when there is no travel', () => {
    expect(clampSheetOffset(50, -10)).toBe(0)
  })
})

describe('getSnapOffset', () => {
  it('maps snaps to offsets', () => {
    expect(getSnapOffset('half', TRAVEL)).toBe(0)
    expect(getSnapOffset('collapsed', TRAVEL)).toBe(TRAVEL)
  })
})

describe('getSnapOffset with no travel', () => {
  it('never goes negative', () => {
    expect(getSnapOffset('collapsed', -40)).toBe(0)
    expect(getSnapOffset('half', -40)).toBe(0)
  })
})

describe('getReleaseVelocity', () => {
  it('is px per ms over the samples in the window', () => {
    const samples = [{
      time: 0,
      y: 0 
    }, {
      time: 50,
      y: 25 
    }, {
      time: 100,
      y: 100 
    }]
    expect(getReleaseVelocity(samples, 100)).toBe(1)
  })

  it('is negative for an upward drag', () => {
    expect(getReleaseVelocity([{
      time: 0,
      y: 100 
    }, {
      time: 50,
      y: 50 
    }], 50)).toBe(-1)
  })

  it('ignores samples older than the window', () => {
    const samples = [{
      time: 0,
      y: 0 
    }, {
      time: 400,
      y: 100 
    }, {
      time: 450,
      y: 110 
    }]
    expect(getReleaseVelocity(samples, 450)).toBeCloseTo(0.2)
  })

  it('is 0 with a single sample', () => {
    expect(getReleaseVelocity([{
      time: 10,
      y: 50 
    }], 20)).toBe(0)
  })

  it('is 0 when the pointer was held still past the window before release', () => {
    expect(getReleaseVelocity([{
      time: 0,
      y: 0 
    }, {
      time: 50,
      y: 200 
    }], 500)).toBe(0)
  })

  it('is 0 without samples or when timestamps do not advance', () => {
    expect(getReleaseVelocity([], 10)).toBe(0)
    expect(getReleaseVelocity([{
      time: 5,
      y: 0 
    }, {
      time: 5,
      y: 30 
    }], 5)).toBe(0)
  })
})

describe('resolveSheetSnap', () => {
  it('stays put when there is no travel', () => {
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 100,
      velocityY: 2,
      travel: 0 
    })).toBe('half')
  })

  it('snaps to the nearer position on a slow drag', () => {
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 100,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('half')
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 200,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('collapsed')
    expect(resolveSheetSnap({
      from: 'collapsed',
      deltaY: -100,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('collapsed')
    expect(resolveSheetSnap({
      from: 'collapsed',
      deltaY: -200,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('half')
  })

  it('treats an exact midpoint as half', () => {
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 150,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('half')
  })

  it('decides by position just under the flick threshold', () => {
    const slow = SHEET_FLICK_VELOCITY - 0.01
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 20,
      velocityY: slow,
      travel: TRAVEL 
    })).toBe('half')
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 200,
      velocityY: slow,
      travel: TRAVEL 
    })).toBe('collapsed')
  })

  it('treats a negative travel as no travel', () => {
    expect(resolveSheetSnap({
      from: 'collapsed',
      deltaY: -100,
      velocityY: -2,
      travel: -5 
    })).toBe('collapsed')
  })

  it('lets a downward flick collapse even after a short drag', () => {
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 20,
      velocityY: SHEET_FLICK_VELOCITY,
      travel: TRAVEL 
    })).toBe('collapsed')
  })

  it('lets an upward flick expand even after a short drag', () => {
    expect(resolveSheetSnap({
      from: 'collapsed',
      deltaY: -20,
      velocityY: -SHEET_FLICK_VELOCITY,
      travel: TRAVEL 
    })).toBe('half')
  })

  it('lets a flick override the position', () => {
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: 250,
      velocityY: -1,
      travel: TRAVEL 
    })).toBe('half')
  })

  it('ignores a drag beyond the range', () => {
    expect(resolveSheetSnap({
      from: 'collapsed',
      deltaY: 500,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('collapsed')
    expect(resolveSheetSnap({
      from: 'half',
      deltaY: -500,
      velocityY: 0,
      travel: TRAVEL 
    })).toBe('half')
  })
})
