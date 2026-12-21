import {
  DEFAULT_MAX_HEART_RATE,
  DEFAULT_RESTING_HEART_RATE,
  MAX_MAX_HEART_RATE,
  MAX_RESTING_HEART_RATE,
  MIN_MAX_HEART_RATE,
  MIN_RESTING_HEART_RATE
} from '@/constants/heartRate'
import type { ParsedFit } from '@/model/fitParser'

type HeartRateSource = Partial<Pick<ParsedFit, 'user_profile' | 'zones_target' | 'time_in_zone'>>

export interface HeartRateSettings {
  restingHeartRate: number;
  maxHeartRate: number;
  /** True when no valid resting heart rate was found and the default is used */
  isDefaultRestingHeartRate: boolean;
}

function isInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function firstValid(candidates: unknown[], min: number, max: number): number | undefined {
  return candidates.find((value) => isInRange(value, min, max)) as number | undefined
}

/**
 * Resolve resting / max heart rate from a parsed FIT file.
 * Garmin writes 0 for settings the user never configured, so out-of-range
 * values are skipped and the next source (or the default) is used instead.
 * The result is always accepted by HeartRateZoneAnalyzer.
 */
export function resolveHeartRateSettings(fitData?: HeartRateSource | null): HeartRateSettings {
  const timeInZone = Array.isArray(fitData?.time_in_zone) ? fitData.time_in_zone : []

  const resting = firstValid(
    [fitData?.user_profile?.resting_heart_rate, ...timeInZone.map((zone) => zone?.resting_heart_rate)],
    MIN_RESTING_HEART_RATE,
    MAX_RESTING_HEART_RATE
  )

  const maxHeartRate = firstValid(
    [fitData?.zones_target?.max_heart_rate, ...timeInZone.map((zone) => zone?.max_heart_rate)],
    MIN_MAX_HEART_RATE,
    MAX_MAX_HEART_RATE
  ) ?? DEFAULT_MAX_HEART_RATE

  const useDefaultResting = resting === undefined || resting >= maxHeartRate

  return {
    restingHeartRate: useDefaultResting ? DEFAULT_RESTING_HEART_RATE : resting,
    maxHeartRate,
    isDefaultRestingHeartRate: useDefaultResting
  }
}
