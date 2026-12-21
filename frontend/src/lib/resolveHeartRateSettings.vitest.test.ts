import { describe, expect, it } from 'vitest'
import { DEFAULT_MAX_HEART_RATE, DEFAULT_RESTING_HEART_RATE } from '@/constants/heartRate'
import { HeartRateZoneAnalyzer } from './heartRateZoneAnalyzer'
import { resolveHeartRateSettings } from './resolveHeartRateSettings'

const ts = '2026-01-01T00:00:00.000Z'

describe('resolveHeartRateSettings', () => {
  it('handles a real Garmin file: resting 0, no zones_target max, max from time_in_zone', () => {
    const result = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 0 },
      zones_target: {},
      time_in_zone: [
        {
          timestamp: ts,
          max_heart_rate: 199,
          resting_heart_rate: 0,
          threshold_heart_rate: 0 
        },
        {
          timestamp: ts,
          max_heart_rate: 199,
          resting_heart_rate: 0,
          threshold_heart_rate: 0 
        },
      ],
    })
    expect(result).toEqual({
      restingHeartRate: 60,
      maxHeartRate: 199,
      isDefaultRestingHeartRate: true 
    })
  })

  it('uses valid user_profile / zones_target values as-is', () => {
    const result = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 48 },
      zones_target: { max_heart_rate: 185 },
      time_in_zone: [{
        timestamp: ts,
        max_heart_rate: 199,
        resting_heart_rate: 55 
      }],
    })
    expect(result).toEqual({
      restingHeartRate: 48,
      maxHeartRate: 185,
      isDefaultRestingHeartRate: false 
    })
  })

  it('falls back to time_in_zone resting when user_profile is invalid', () => {
    const result = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 0 },
      time_in_zone: [{
        timestamp: ts,
        resting_heart_rate: 0 
      }, {
        timestamp: ts,
        resting_heart_rate: 52 
      }],
    })
    expect(result.restingHeartRate).toBe(52)
    expect(result.isDefaultRestingHeartRate).toBe(false)
  })

  it('falls back when values are out of range', () => {
    const result = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 250 },
      zones_target: { max_heart_rate: 50 },
    })
    expect(result).toEqual({
      restingHeartRate: DEFAULT_RESTING_HEART_RATE,
      maxHeartRate: DEFAULT_MAX_HEART_RATE,
      isDefaultRestingHeartRate: true,
    })
  })

  it('returns defaults for empty / undefined / null / NaN input', () => {
    const defaults = {
      restingHeartRate: DEFAULT_RESTING_HEART_RATE,
      maxHeartRate: DEFAULT_MAX_HEART_RATE,
      isDefaultRestingHeartRate: true,
    }
    expect(resolveHeartRateSettings({})).toEqual(defaults)
    expect(resolveHeartRateSettings(undefined)).toEqual(defaults)
    expect(resolveHeartRateSettings(null)).toEqual(defaults)
    expect(resolveHeartRateSettings({
      user_profile: { resting_heart_rate: NaN },
      zones_target: { max_heart_rate: NaN },
      time_in_zone: [null, undefined, {}] as never,
    })).toEqual(defaults)
  })

  it('falls back resting to default when resting >= max', () => {
    const result = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 100 },
      zones_target: { max_heart_rate: 100 },
    })
    expect(result).toEqual({
      restingHeartRate: 60,
      maxHeartRate: 100,
      isDefaultRestingHeartRate: true 
    })
  })

  it('always yields values the analyzer accepts', () => {
    const { restingHeartRate, maxHeartRate } = resolveHeartRateSettings({
      user_profile: { resting_heart_rate: 0 },
      time_in_zone: [{
        timestamp: ts,
        max_heart_rate: 199,
        resting_heart_rate: 0 
      }],
    })
    expect(() => new HeartRateZoneAnalyzer(restingHeartRate, maxHeartRate)).not.toThrow()
  })
})
