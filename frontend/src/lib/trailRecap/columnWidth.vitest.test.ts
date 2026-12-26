import { describe, expect, it } from 'vitest'
import { clampColumnWidth, COLUMN_LIMITS, DEFAULT_COLUMN_WIDTHS, getColumnRange, MIN_WALL_WIDTH, parseColumnWidth } from './columnWidth'

describe('clampColumnWidth', () => {
  it('keeps the defaults in a common window', () => {
    expect(clampColumnWidth('preview', DEFAULT_COLUMN_WIDTHS.preview, 1024)).toBe(432)
    expect(clampColumnWidth('adjust', DEFAULT_COLUMN_WIDTHS.adjust, 1280)).toBe(640)
  })

  it.each(['preview', 'adjust'] as const)('stops at both ends (%s)', (mode) => {
    expect(clampColumnWidth(mode, 10, 1920)).toBe(COLUMN_LIMITS[mode].min)
    expect(clampColumnWidth(mode, 5000, 1920)).toBe(COLUMN_LIMITS[mode].max)
  })

  it('leaves the wall its two columns in a narrower window', () => {
    expect(clampColumnWidth('adjust', 960, 1024)).toBe(1024 - MIN_WALL_WIDTH)
  })

  it('never returns an empty range', () => {
    expect(getColumnRange('preview', 300)).toEqual({
      min: 336,
      max: 336,
    })
  })
})

describe('parseColumnWidth', () => {
  it('reads a stored width within the limits of its mode', () => {
    expect(parseColumnWidth('preview', '500')).toBe(500)
    expect(parseColumnWidth('adjust', '900')).toBe(900)
    expect(parseColumnWidth('preview', '900')).toBeNull()
  })

  it.each([null, '', '  ', 'abc', 'NaN', 'Infinity', '-400', '0', '99999', '{}'])('rejects %j', (stored) => {
    expect(parseColumnWidth('preview', stored)).toBeNull()
  })
})
