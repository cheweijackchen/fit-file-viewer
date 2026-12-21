import { describe, expect, it } from 'vitest'
import { FitDataFormatter } from './fitDataFormatter'

// 300.13 km in 9:59:48 → 119.9 s/km, which used to round to "01:60"
const METERS_PER_SECOND_NEAR_TWO_MINUTES = 300130 / 35988

describe('FitDataFormatter pace carry', () => {
  const formatter = new FitDataFormatter({ speedUnit: 'm/s' })

  it('carries 60 seconds into the minute for pace field (min/km)', () => {
    const result = formatter.format('pace', METERS_PER_SECOND_NEAR_TWO_MINUTES, { speedUnit: 'min/km' })
    expect(result.value).toBe('02:00')
  })

  it('carries 60 seconds into the minute for pace field (min/mi)', () => {
    // 1609.34 / (v * 60) = 1.99999.. min → 1:59.9996 → 02:00
    const result = formatter.format('pace', 1609.34 / 119.9999, { speedUnit: 'mph' })
    expect(result.value).toBe('02:00')
  })

  it('carries 60 seconds into the minute for speed field with min/km', () => {
    const result = formatter.format('speed', METERS_PER_SECOND_NEAR_TWO_MINUTES, { speedUnit: 'min/km' })
    expect(result.value).toBe('02:00')
  })

  it('keeps ordinary paces unchanged', () => {
    expect(formatter.format('pace', 1000 / 330, { speedUnit: 'min/km' }).value).toBe('05:30')
    expect(formatter.format('speed', 1000 / 359, { speedUnit: 'min/km' }).value).toBe('05:59')
  })
})

describe('FitDataFormatter duration', () => {
  const formatter = new FitDataFormatter({ speedUnit: 'm/s' })

  it('formats h:mm:ss and m:ss without rounding up past 59 seconds', () => {
    expect(formatter.format('duration', 35988.9).value).toBe('9:59:48')
    expect(formatter.format('duration', 119.9).value).toBe('1:59')
  })
})
