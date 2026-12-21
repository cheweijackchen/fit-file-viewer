import { describe, expect, it } from 'vitest'
import { clampBackgroundTransform, computeCoverRect } from './background'
import { panBackgroundTransform, previewDeltaToFrame, zoomBackgroundTransformAt } from './backgroundPan'

const CENTER = {
  zoom: 1,
  centerX: 0.5,
  centerY: 0.5 
}

describe('panBackgroundTransform', () => {
  it('moves the image with the pointer (center moves opposite)', () => {
    // 4000x1000 image in a 1080x1920 frame: cover width is 7680, so there is horizontal room.
    const rect = computeCoverRect(4000, 1000, 1080, 1920, CENTER)
    const next = panBackgroundTransform(4000, 1000, 1080, 1920, CENTER, 100, 0)
    expect(next.centerX).toBeCloseTo(0.5 - (100 / rect.width))
    const moved = computeCoverRect(4000, 1000, 1080, 1920, next)
    expect(moved.x - rect.x).toBeCloseTo(100)
  })

  it('does not move an axis with no spare room', () => {
    const next = panBackgroundTransform(4000, 1000, 1080, 1920, CENTER, 0, 500)
    expect(next.centerY).toBeCloseTo(0.5)
  })

  it('clamps so the image keeps covering the frame', () => {
    const next = panBackgroundTransform(4000, 1000, 1080, 1920, CENTER, 1e6, 0)
    const rect = computeCoverRect(4000, 1000, 1080, 1920, next)
    expect(rect.x).toBeLessThanOrEqual(1e-6)
    const far = panBackgroundTransform(4000, 1000, 1080, 1920, CENTER, -1e6, 0)
    const farRect = computeCoverRect(4000, 1000, 1080, 1920, far)
    expect(farRect.x + farRect.width).toBeGreaterThanOrEqual(1080 - 1e-6)
  })

  it('keeps the zoom and stays pure', () => {
    const input = {
      ...CENTER,
      zoom: 2 
    }
    const next = panBackgroundTransform(1000, 1000, 1080, 1920, input, 30, 40)
    expect(next.zoom).toBe(2)
    expect(input.centerX).toBe(0.5)
  })

  it('leaves invalid geometry untouched', () => {
    expect(panBackgroundTransform(0, 0, 1080, 1920, CENTER, 10, 10)).toEqual(CENTER)
  })
})

describe('previewDeltaToFrame', () => {
  it('scales preview pixels to template pixels', () => {
    expect(previewDeltaToFrame(10, 270, 1080)).toBe(40)
  })

  it('returns 0 for a zero-size preview', () => {
    expect(previewDeltaToFrame(10, 0, 1080)).toBe(0)
  })
})

describe('zoomBackgroundTransformAt', () => {
  const IMG = [4000, 1000] as const
  const FRAME = [1080, 1920] as const
  const start = {
    zoom: 1.5,
    centerX: 0.5,
    centerY: 0.5 
  }

  function imagePointAt(transform: typeof start, x: number, y: number) {
    const rect = computeCoverRect(IMG[0], IMG[1], FRAME[0], FRAME[1], transform)
    return {
      u: (x - rect.x) / rect.width,
      v: (y - rect.y) / rect.height 
    }
  }

  it('keeps the anchored image point in place', () => {
    const before = imagePointAt(start, 700, 600)
    const next = zoomBackgroundTransformAt(IMG[0], IMG[1], FRAME[0], FRAME[1], start, 2.5, 700, 600)
    const after = imagePointAt(next, 700, 600)
    expect(next.zoom).toBeCloseTo(2.5)
    expect(after.u).toBeCloseTo(before.u)
    expect(after.v).toBeCloseTo(before.v)
  })

  it('equals a plain zoom change when anchored at the frame center', () => {
    const next = zoomBackgroundTransformAt(IMG[0], IMG[1], FRAME[0], FRAME[1], start, 3, 540, 960)
    expect(next.zoom).toBe(3)
    expect(next.centerX).toBeCloseTo(0.5)
    expect(next.centerY).toBeCloseTo(0.5)
  })

  it('clamps the zoom to the supported range', () => {
    const high = zoomBackgroundTransformAt(IMG[0], IMG[1], FRAME[0], FRAME[1], start, 99, 100, 100)
    expect(high.zoom).toBe(4)
    const low = zoomBackgroundTransformAt(IMG[0], IMG[1], FRAME[0], FRAME[1], start, 0.01, 100, 100)
    expect(low.zoom).toBe(1)
  })

  it('returns an already-clamped transform after zooming out near an edge', () => {
    const panned = panBackgroundTransform(IMG[0], IMG[1], FRAME[0], FRAME[1], {
      ...start,
      zoom: 4 
    }, 1e6, 0)
    // Zooming out around the frame's left edge would put the center out of range without the clamp.
    const next = zoomBackgroundTransformAt(IMG[0], IMG[1], FRAME[0], FRAME[1], panned, 1, 10, 10)
    expect(next).toEqual(clampBackgroundTransform(IMG[0], IMG[1], FRAME[0], FRAME[1], next))
    const rect = computeCoverRect(IMG[0], IMG[1], FRAME[0], FRAME[1], next)
    expect(rect.x).toBeLessThanOrEqual(1e-6)
    expect(rect.x + rect.width).toBeGreaterThanOrEqual(FRAME[0] - 1e-6)
  })

  it('leaves invalid geometry or input untouched', () => {
    expect(zoomBackgroundTransformAt(0, 0, 1080, 1920, CENTER, 2, 10, 10)).toEqual(CENTER)
    expect(zoomBackgroundTransformAt(1000, 1000, 1080, 1920, CENTER, Number.NaN, 10, 10)).toEqual(CENTER)
  })
})
