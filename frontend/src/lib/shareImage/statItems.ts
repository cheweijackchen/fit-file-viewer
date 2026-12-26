import {
  formatShareDistanceKm,
  formatShareDuration,
  formatSharePace,
  formatShareSpeedKmh,
  formatShareMeters,
} from './format'
import type { ShareLabels, ShareStats } from './types'

export interface StatItem {
  value: string;
  unit?: string;
  label: string;
}

export interface ShareStatItems {
  /** Every item is null when the activity has no data for it. */
  distance: StatItem | null;
  ascent: StatItem | null;
  time: StatItem | null;
  pace: StatItem | null;
  avgSpeed: StatItem | null;
  heartRate: StatItem | null;
  maxElevation: StatItem | null;
}

export function buildShareStatItems(stats: ShareStats, labels: ShareLabels): ShareStatItems {
  return {
    distance: stats.distanceKm > 0
      ? {
        value: formatShareDistanceKm(stats.distanceKm),
        unit: 'km',
        label: labels.distance,
      }
      : null,
    ascent: stats.ascentM === null ? null : {
      value: formatShareMeters(stats.ascentM),
      unit: 'm',
      label: labels.ascent,
    },
    time: stats.durationSec > 0
      ? {
        value: formatShareDuration(stats.durationSec),
        label: labels.time,
      }
      : null,
    pace: stats.avgPaceSecPerKm === null ? null : {
      value: formatSharePace(stats.avgPaceSecPerKm),
      unit: '/km',
      label: labels.avgPace,
    },
    avgSpeed: stats.avgSpeedKmh === null ? null : {
      value: formatShareSpeedKmh(stats.avgSpeedKmh),
      unit: 'km/h',
      label: labels.avgSpeed
    },
    heartRate: stats.avgHeartRate === null ? null : {
      value: String(stats.avgHeartRate),
      unit: 'bpm',
      label: labels.avgHeartRate 
    },
    maxElevation: stats.maxElevationM === null ? null : {
      value: formatShareMeters(stats.maxElevationM),
      unit: 'm',
      label: labels.maxElevation 
    },
  }
}

type SupplementalKey = 'heartRate' | 'maxElevation' | 'pace'

/** First available item of `priority`; null when the activity has none of them. */
export function pickSupplementalStat(items: ShareStatItems, priority: SupplementalKey[]): StatItem | null {
  for (const key of priority) {
    const item = items[key]
    if (item) {
      return item
    }
  }
  return null
}

/** Drops the stats without data, so a template's layout closes up around them. */
export function presentStats(items: readonly (StatItem | null)[]): StatItem[] {
  return items.filter(item => item !== null)
}

export const COLUMN_SUPPLEMENT_PRIORITY: SupplementalKey[] = ['heartRate', 'pace']
export const GRID_SUPPLEMENT_PRIORITY: SupplementalKey[] = ['heartRate', 'maxElevation', 'pace']
