import { formatShareDistanceKm, formatShareDuration, formatShareMeters } from './format'
import type { ShareStats } from './types'

export interface StatSegment {
  value: string;
  unit?: string;
}

/** Distance, ascent and time as display segments; zero-valued stats are omitted. */
export function buildStatSegments(stats: Pick<ShareStats, 'distanceKm' | 'ascentM' | 'durationSec'>): StatSegment[] {
  const segments: StatSegment[] = []
  if (stats.distanceKm > 0) {
    segments.push({
      value: formatShareDistanceKm(stats.distanceKm),
      unit: 'km' 
    })
  }
  if (stats.ascentM > 0) {
    segments.push({
      value: `+${formatShareMeters(stats.ascentM)}`,
      unit: 'm' 
    })
  }
  if (stats.durationSec > 0) {
    segments.push({ value: formatShareDuration(stats.durationSec) })
  }
  return segments
}
