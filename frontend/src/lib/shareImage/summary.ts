import { formatShareDistanceKm, formatShareDuration, formatShareMeters } from './format'
import type { ShareStats } from './types'

export interface StatSegment {
  value: string;
  unit?: string;
}

/** Distance, ascent and time as display segments; stats without data are omitted (a real 0 m ascent stays). */
export function buildStatSegments(stats: Pick<ShareStats, 'distanceKm' | 'ascentM' | 'durationSec'>): StatSegment[] {
  const segments: StatSegment[] = []
  if (stats.distanceKm > 0) {
    segments.push({
      value: formatShareDistanceKm(stats.distanceKm),
      unit: 'km' 
    })
  }
  if (stats.ascentM !== null) {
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
