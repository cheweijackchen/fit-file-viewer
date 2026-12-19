import { describe, expect, it } from 'vitest'
import { sanitizeFileName } from './sanitizeFileName'

describe('sanitizeFileName', () => {
  it('replaces invalid characters', () => {
    expect(sanitizeFileName('Mt. Yu/Shan: 1?')).toBe('Mt. Yu_Shan_ 1_')
  })

  it('falls back to "activity" for empty input', () => {
    expect(sanitizeFileName('  ')).toBe('activity')
    expect(sanitizeFileName(null)).toBe('activity')
    expect(sanitizeFileName(undefined)).toBe('activity')
  })
})
