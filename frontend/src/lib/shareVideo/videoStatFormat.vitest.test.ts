import { describe, expect, it } from 'vitest'
import { formatVideoPace, formatVideoSpeed, padPaceText, padSpeedText } from './videoStatFormat'

describe('formatVideoPace', () => {
  it('pads single-digit minutes', () => {
    expect(formatVideoPace(330)).toBe('05:30')
    expect(formatVideoPace(59)).toBe('00:59')
  })

  it('keeps two-digit minutes, up to the 59:59 limit', () => {
    expect(formatVideoPace(600)).toBe('10:00')
    expect(formatVideoPace(3599)).toBe('59:59')
  })

  it('shows -- when unknown', () => {
    expect(formatVideoPace(null)).toBe('--')
    expect(formatVideoPace(0)).toBe('--')
  })

  it('pads an already formatted text and leaves other text alone', () => {
    expect(padPaceText('6:40')).toBe('06:40')
    expect(padPaceText('12:05')).toBe('12:05')
    expect(padPaceText('--')).toBe('--')
  })
})

describe('formatVideoSpeed', () => {
  it('pads the integer part to two digits', () => {
    expect(formatVideoSpeed(5.2)).toBe('05.2')
    expect(formatVideoSpeed(12.34)).toBe('12.3')
    expect(formatVideoSpeed(0.3)).toBe('00.3')
  })

  it('shows -- above 99.9 km/h and when unknown', () => {
    expect(formatVideoSpeed(99.9)).toBe('99.9')
    expect(formatVideoSpeed(99.96)).toBe('--')
    expect(formatVideoSpeed(150)).toBe('--')
    expect(formatVideoSpeed(null)).toBe('--')
    expect(formatVideoSpeed(0)).toBe('--')
  })

  it('pads an already formatted text and leaves other text alone', () => {
    expect(padSpeedText('9.0')).toBe('09.0')
    expect(padSpeedText('10.0')).toBe('10.0')
    expect(padSpeedText('--')).toBe('--')
  })
})
