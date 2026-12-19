import { describe, expect, it } from 'vitest'
import { computeCoverRect } from './background'
import { panBackgroundTransform, previewDeltaToFrame } from './backgroundPan'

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
