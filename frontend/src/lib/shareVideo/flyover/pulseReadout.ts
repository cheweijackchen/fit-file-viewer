import { heartRateZoneIndex } from './pulseZones'
import { formatSharePace } from '../../shareImage/format'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'

export const NO_PULSE_VALUE = '--'

export interface PulseReadout {
  /** The big number. */
  value: string;
  unit: string;
  /** Zone index 0..4 of the big number; null = no zone (a pace view, or no heart rate reading yet). */
  zone: number | null;
  /** True when the big number is a heart rate (the heart icon belongs to it, also while there is no reading yet). */
  heartView: boolean;
  /** Small line under the zone pill: a label, and the value when it is a separate number. */
  caption: { label: string; value: string | null; };
}

/** True when the activity recorded any heart rate, so the heart view makes sense; otherwise the pace view is used. */
export function hasHeartRate(data: ShareRenderData): boolean {
  return (data.timeline ?? []).some(point => point.heartRate !== null && point.heartRate > 0)
    || (data.stats.avgHeartRate ?? 0) > 0
}

function roundedHeartRate(value: number | null | undefined): number | null {
  return value === null || value === undefined || !Number.isFinite(value) || value <= 0 ? null : Math.round(value)
}

/**
 * What the overlay shows: while flying, the live reading of the marker; once the route is flown (`finished`),
 * the average of the whole activity.
 */
export function buildPulseReadout(
  data: ShareRenderData,
  labels: ShareLabels,
  sample: ActivitySample | null,
  finished: boolean,
  heartView: boolean,
): PulseReadout {
  if (!heartView) {
    const pace = finished ? data.stats.avgPaceSecPerKm : sample?.paceSecPerKm ?? null
    const text = formatSharePace(pace)
    return {
      value: text,
      unit: text === NO_PULSE_VALUE ? '' : '/km',
      zone: null,
      heartView: false,
      caption: {
        label: finished ? labels.avgPace : labels.pace,
        value: null 
      },
    }
  }
  const average = roundedHeartRate(data.stats.avgHeartRate)
  const live = roundedHeartRate(sample?.heartRate)
  const shown = finished ? average ?? live : live ?? average
  return {
    value: shown === null ? NO_PULSE_VALUE : String(shown),
    unit: shown === null ? '' : 'bpm',
    zone: shown === null ? null : heartRateZoneIndex(shown, data.heartRateSettings),
    heartView: true,
    caption: finished
      ? {
        label: labels.avgHeartRate,
        value: null 
      }
      : {
        label: labels.avgHeartRate,
        value: average === null ? null : String(average) 
      },
  }
}
