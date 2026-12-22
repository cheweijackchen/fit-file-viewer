import { describe, expect, it } from 'vitest'
import { lineWidthScale } from './mapCamera'

describe('lineWidthScale', () => {
  it('leaves lines at sea level alone', () => {
    expect(lineWidthScale(250, 0)).toBe(1)
    expect(lineWidthScale(250, 3)).toBeCloseTo(1, 1)
  })

  it('cancels the magnification of high terrain close to the camera', () => {
    // 720 m above ground drawn at 7280 m: MapLibre magnifies by 8000 / 720.
    expect(lineWidthScale(8000, 7280)).toBeCloseTo(720 / 8000)
  })

  it('never widens or inverts lines for ground below sea level or above the camera', () => {
    expect(lineWidthScale(250, -400)).toBe(1)
    expect(lineWidthScale(100, 200)).toBe(1)
  })
})
