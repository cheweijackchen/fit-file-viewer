import type { ActivitySample, ActivitySeries } from './activitySeries'
import type { PathSegmentPosition } from './pathProgress'
import { clamp01 } from './timeline'
import type { ShareStatKey } from './types'
import { formatVideoPace, formatVideoSpeed } from './videoStatFormat'
import {
  formatShareDistanceKm,
  formatShareDuration,
  formatShareMeters,
} from '../shareImage/format'
import type { StatItem } from '../shareImage/statItems'
import type { ShareLabels } from '../shareImage/types'

/** One piece of text of a stat; two layers with fractional alphas make a cross-fade. */
export interface StatLayer {
  item: StatItem;
  alpha: number;
  /** An instant value: its digits are drawn in fixed-width cells. Final items use plain text. */
  fixedDigits?: boolean;
}

/** The widest strings a stat can show, so its layout can be locked while the values change. */
export interface StatReservation {
  value: string;
  unit: string;
  label: string;
}

export interface LiveStatInput {
  key: ShareStatKey;
  /** The final (static) value, which the stat settles on. */
  item: StatItem;
}

export interface LiveFrameState {
  /** False during the intro: instant values are not available yet. */
  started: boolean;
  /** True from the end of the marker's travel on. */
  finished: boolean;
  /** Where the marker is on the path. */
  segment: PathSegmentPosition;
  /** 0..1 progress of the instant → average switch. */
  swap: number;
}

export interface LiveStats {
  reservations: StatReservation[];
  /** Layers per stat, in input order. */
  frameAt: (state: LiveFrameState) => StatLayer[][];
}

/** Stats that show an instant value while travelling and the activity average afterwards. */
const AVERAGED_KEYS: ReadonlySet<ShareStatKey> = new Set(['pace', 'speed', 'avgHeartRate'])

const NO_VALUE = '--'

/**
 * Instant pace / speed can be wider between two samples than at any sample, so their width is
 * reserved from the format's upper bound instead (see MAX_PACE_SEC_PER_KM / MAX_SPEED_KMH).
 */
const BOUNDED_RESERVATIONS: Partial<Record<ShareStatKey, { value: string; unit: string; }>> = {
  pace: {
    value: '59:59',
    unit: '/km' 
  },
  speed: {
    value: '99.9',
    unit: 'km/h' 
  },
}

function instantItem(input: LiveStatInput, sample: ActivitySample, started: boolean, labels: ShareLabels): StatItem {
  const { key, item } = input
  switch (key) {
    case 'distance':
      return {
        ...item,
        value: formatShareDistanceKm(sample.distanceKm) 
      }
    case 'ascent':
      return {
        ...item,
        value: formatShareMeters(sample.ascentM) 
      }
    case 'duration':
      return {
        ...item,
        value: formatShareDuration(sample.elapsedSec) 
      }
    case 'maxElevation':
      return sample.maxElevationM === null ? item : {
        ...item,
        value: formatShareMeters(sample.maxElevationM) 
      }
    case 'pace': {
      const pace = started ? sample.paceSecPerKm : null
      return {
        value: formatVideoPace(pace),
        unit: pace === null ? undefined : '/km',
        label: labels.pace,
      }
    }
    case 'speed': {
      const value = started ? formatVideoSpeed(sample.speedKmh) : NO_VALUE
      return {
        value,
        unit: value === NO_VALUE ? undefined : 'km/h',
        label: labels.speed,
      }
    }
    case 'avgHeartRate': {
      const heartRate = started ? sample.heartRate : null
      return {
        value: heartRate === null ? NO_VALUE : String(heartRate),
        unit: heartRate === null ? undefined : 'bpm',
        label: labels.heartRate,
      }
    }
  }
}

function widest(current: string, candidate: string | undefined): string {
  return candidate !== undefined && candidate.length > current.length ? candidate : current
}

/**
 * Turns the activity series into the stat texts of a video frame. Without a series every stat stays
 * on its final value (the former static video).
 */
export function createLiveStats(
  inputs: LiveStatInput[],
  labels: ShareLabels,
  series: ActivitySeries | null,
): LiveStats {
  const reservations: StatReservation[] = inputs.map(({ item }) => ({
    value: item.value,
    unit: item.unit ?? '',
    label: item.label,
  }))

  if (series) {
    for (let i = 0; i < series.pointCount; i++) {
      const sample = series.sampleAt(i, 0)
      inputs.forEach((input, s) => {
        if (BOUNDED_RESERVATIONS[input.key]) {
          return
        }
        const instant = instantItem(input, sample, true, labels)
        reservations[s] = {
          value: widest(reservations[s].value, instant.value),
          unit: widest(reservations[s].unit, instant.unit),
          label: widest(reservations[s].label, instant.label),
        }
      })
    }
    // Instant labels exist even if no sampled value shows them (e.g. an all-"--" pace).
    inputs.forEach(({ key }, s) => {
      const bounded = BOUNDED_RESERVATIONS[key]
      if (bounded) {
        reservations[s] = {
          ...reservations[s],
          value: widest(reservations[s].value, bounded.value),
          unit: widest(reservations[s].unit, bounded.unit),
        }
      }
      if (AVERAGED_KEYS.has(key)) {
        const label = key === 'pace' ? labels.pace : key === 'speed' ? labels.speed : labels.heartRate
        reservations[s] = {
          ...reservations[s],
          label: widest(reservations[s].label, label) 
        }
      }
    })
  }

  return {
    reservations,
    frameAt(state) {
      if (!series || (state.finished && state.swap >= 1)) {
        return inputs.map(({ item }) => [{
          item,
          alpha: 1 
        }])
      }
      const sample = series.sampleAt(state.segment.index, state.segment.local)
      return inputs.map((input) => {
        const averaged = AVERAGED_KEYS.has(input.key)
        if (!averaged) {
          return [{
            item: state.finished ? input.item : instantItem(input, sample, state.started, labels),
            alpha: 1,
            fixedDigits: !state.finished,
          }]
        }
        const swap = state.finished ? clamp01(state.swap) : 0
        const layers: StatLayer[] = []
        const instantAlpha = 1 - clamp01(swap * 2)
        const averageAlpha = clamp01((swap * 2) - 1)
        if (instantAlpha > 0) {
          layers.push({
            item: instantItem(input, sample, state.started, labels),
            alpha: instantAlpha,
            fixedDigits: true,
          })
        }
        if (averageAlpha > 0) {
          layers.push({
            item: input.item,
            alpha: averageAlpha 
          })
        }
        return layers
      })
    },
  }
}
