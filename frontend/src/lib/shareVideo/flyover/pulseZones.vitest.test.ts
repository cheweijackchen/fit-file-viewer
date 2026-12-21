import { describe, expect, it } from 'vitest'
import { heartRateZoneIndex, PULSE_ZONE_COUNT, resolvePulseColors, zoneCode } from './pulseZones'

describe('heartRateZoneIndex', () => {
  // Zones are percentages of heart-rate reserve with the app defaults (rest 60, max 200): 144 / 158 / 172 / 186 bpm.
  it('rises with the heart rate across the five zones', () => {
    expect(heartRateZoneIndex(100)).toBe(0)
    expect(heartRateZoneIndex(150)).toBe(1)
    expect(heartRateZoneIndex(165)).toBe(2)
    expect(heartRateZoneIndex(175)).toBe(3)
    expect(heartRateZoneIndex(190)).toBe(4)
  })

  it('clamps below the first zone and above the maximum', () => {
    expect(heartRateZoneIndex(30)).toBe(0)
    expect(heartRateZoneIndex(260)).toBe(4)
  })

  it('treats unusable readings as the first zone', () => {
    expect(heartRateZoneIndex(Number.NaN)).toBe(0)
    expect(heartRateZoneIndex(-5)).toBe(0)
  })
})

describe('zoneCode', () => {
  it('is a language-neutral Z code, clamped to the zones', () => {
    expect(zoneCode(0)).toBe('Z1')
    expect(zoneCode(2)).toBe('Z3')
    expect(zoneCode(9)).toBe('Z5')
  })
})

describe('resolvePulseColors', () => {
  it('gives one color per zone', () => {
    const colors = resolvePulseColors()
    expect(colors.zones).toHaveLength(PULSE_ZONE_COUNT)
    expect(colors.zones.every(c => c.length > 0)).toBe(true)
  })
})
