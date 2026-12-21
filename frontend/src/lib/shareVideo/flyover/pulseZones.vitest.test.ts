import { describe, expect, it } from 'vitest'
import { heartRateZoneIndex, PULSE_ZONE_COUNT, resolvePulseColors, resolvePulseHeartRateSettings, zoneCode } from './pulseZones'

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

describe('heartRateZoneIndex with heart-rate settings', () => {
  // Rest 50 / max 180: reserve 130 → zone starts at 128 / 141 / 154 / 167 bpm.
  const settings = {
    restingHeartRate: 50,
    maxHeartRate: 180 
  }

  it('places readings by the given resting and max heart rate', () => {
    expect(heartRateZoneIndex(130, settings)).toBe(1)
    expect(heartRateZoneIndex(130)).toBe(0)
    expect(heartRateZoneIndex(170, settings)).toBe(4)
    expect(heartRateZoneIndex(170)).toBe(2)
  })

  it('fills a missing value with the app default', () => {
    expect(resolvePulseHeartRateSettings({ maxHeartRate: 180 })).toEqual({
      restingHeartRate: 60,
      maxHeartRate: 180 
    })
    expect(resolvePulseHeartRateSettings({ restingHeartRate: 50 })).toEqual({
      restingHeartRate: 50,
      maxHeartRate: 200 
    })
  })

  it('uses the defaults without settings or with unusable ones', () => {
    expect(resolvePulseHeartRateSettings()).toEqual({
      restingHeartRate: 60,
      maxHeartRate: 200 
    })
    expect(resolvePulseHeartRateSettings({
      restingHeartRate: 190,
      maxHeartRate: 180 
    })).toEqual({
      restingHeartRate: 60,
      maxHeartRate: 180 
    })
    expect(heartRateZoneIndex(150, {
      restingHeartRate: 0,
      maxHeartRate: 0 
    })).toBe(1)
  })
})
