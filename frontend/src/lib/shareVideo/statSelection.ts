import type { ShareStatKey } from './types'
import type { ShareStats } from '../shareImage/types'

export const MAX_SELECTED_STATS = 5
export const HIKING_ASCENT_M_PER_KM = 25

/** Display / fallback order. */
const STAT_PRIORITY: ShareStatKey[] = [
  'distance',
  'duration',
  'ascent',
  'pace',
  'speed',
  'avgHeartRate',
  'maxElevation',
]

export function getAvailableStatKeys(stats: ShareStats): ShareStatKey[] {
  const available: Record<ShareStatKey, boolean> = {
    distance: stats.distanceKm > 0,
    // A measured 0 m is a value; null is missing data (same rule as the image templates).
    ascent: stats.ascentM !== null,
    duration: stats.durationSec > 0,
    pace: stats.avgPaceSecPerKm !== null && stats.avgPaceSecPerKm > 0,
    speed: stats.avgSpeedKmh !== null && stats.avgSpeedKmh > 0,
    avgHeartRate: stats.avgHeartRate !== null && stats.avgHeartRate > 0,
    maxElevation: stats.maxElevationM !== null,
  }
  return STAT_PRIORITY.filter(key => available[key])
}

export function isHikingActivity(stats: ShareStats): boolean {
  if (!(stats.distanceKm > 0) || stats.ascentM === null || !(stats.ascentM > 0)) {
    return false
  }
  return stats.ascentM / stats.distanceKm >= HIKING_ASCENT_M_PER_KM
}

export function getDefaultStatKeys(stats: ShareStats): ShareStatKey[] {
  const available = getAvailableStatKeys(stats)
  const preferred: ShareStatKey[] = isHikingActivity(stats)
    ? ['distance', 'ascent', 'duration']
    : ['distance', 'pace', 'duration']
  const chosen = preferred.filter(key => available.includes(key))
  if (chosen.length === 0) {
    chosen.push(...available.filter(key => !chosen.includes(key)).slice(0, preferred.length))
  }
  return chosen.slice(0, MAX_SELECTED_STATS)
}

/** The first `max` of `keys` (display order); no limit given = `MAX_SELECTED_STATS`. */
export function limitStatKeys(keys: readonly ShareStatKey[], max: number = MAX_SELECTED_STATS): ShareStatKey[] {
  return keys.slice(0, Math.max(0, max))
}
