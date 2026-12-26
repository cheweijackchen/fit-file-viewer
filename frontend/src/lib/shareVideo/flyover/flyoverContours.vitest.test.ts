import { describe, expect, it } from 'vitest'
import { CONTOUR_LABEL_INTERVAL_M, THRESHOLDS } from './flyoverContours'

describe('flyover contour intervals', () => {
  it('writes elevation figures only on elevations that have a line', () => {
    for (const [interval] of Object.values(THRESHOLDS)) {
      expect(CONTOUR_LABEL_INTERVAL_M % interval).toBe(0)
    }
  })
})
