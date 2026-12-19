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
  distance: StatItem;
  ascent: StatItem;
  time: StatItem;
  pace: StatItem;
  avgSpeed: StatItem | null;
  heartRate: StatItem | null;
  maxElevation: StatItem | null;
}

export function buildShareStatItems(stats: ShareStats, labels: ShareLabels): ShareStatItems {
  return {
    distance: {
      value: formatShareDistanceKm(stats.distanceKm),
      unit: 'km',
      label: labels.distance 
    },
    ascent: {
      value: formatShareMeters(stats.ascentM),
      unit: 'm',
      label: labels.ascent 
    },
    time: {
      value: formatShareDuration(stats.durationSec),
      label: labels.time 
    },
    pace: {
      value: formatSharePace(stats.avgPaceSecPerKm),
      unit: stats.avgPaceSecPerKm ? '/km' : undefined,
      label: labels.avgPace 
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

/** First available item of `priority`; pace always exists (shows `--` when unknown). */
export function pickSupplementalStat(items: ShareStatItems, priority: SupplementalKey[]): StatItem {
  for (const key of priority) {
    const item = items[key]
    if (item) {
      return item
    }
  }
  return items.pace
}

export const COLUMN_SUPPLEMENT_PRIORITY: SupplementalKey[] = ['heartRate', 'pace']
export const GRID_SUPPLEMENT_PRIORITY: SupplementalKey[] = ['heartRate', 'maxElevation', 'pace']
