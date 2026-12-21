import { interpolateElevation } from './flyoverOverlayKit'
import { cumulativeAscent } from './hudMath'
import { formatShareDistanceKm, formatShareDuration } from '../../shareImage/format'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'
import { formatVideoPace, formatVideoSpeed } from '../videoStatFormat'

export interface HudCell {
  label: string;
  value: string;
  unit: string;
}

/** What the HUD shows at one moment of the flight. */
export interface HudReadings {
  /** Altitude at the moving point; null when the file has no altitude data. */
  altitudeM: number | null;
  distanceKm: number;
  totalKm: number;
  /** Climbed so far; null when it is not known at all. */
  ascentM: number | null;
  cells: HudCell[];
}

/** Live readings at `progress` (0..1 of the route flown); `sample` is the activity series there, null without a timeline. */
export function resolveHudReadings(
  data: ShareRenderData,
  labels: ShareLabels,
  progress: number,
  sample: ActivitySample | null,
): HudReadings {
  const totalKm = data.stats.distanceKm
  const profileEndKm = data.elevationSamples.at(-1)?.distanceKm ?? 0
  const profileKm = progress * profileEndKm
  const distanceKm = sample?.distanceKm ?? (progress * totalKm)
  const altitudeM = sample?.altitudeM ?? interpolateElevation(data.elevationSamples, profileKm)
  const ascentM = sample
    ? sample.ascentM
    : profileAscent(data, progress, profileKm, profileEndKm)
  const hasHeartRate = data.stats.avgHeartRate !== null
  return {
    altitudeM,
    distanceKm,
    totalKm,
    ascentM,
    cells: sample
      ? timelineCells(labels, sample, hasHeartRate)
      : [
        {
          label: labels.distance,
          value: formatShareDistanceKm(distanceKm),
          unit: 'km',
        },
        ...(ascentM === null
          ? []
          : [{
            label: labels.ascent,
            value: String(Math.round(ascentM)),
            unit: 'm',
          }]),
      ],
  }
}

/**
 * Climb so far from the raw profile, scaled so the whole route ends on the official ascent (a noisy profile adds up to
 * far more than the watch's total); spread over the distance when the profile is flat. Null without a profile.
 */
function profileAscent(data: ShareRenderData, progress: number, profileKm: number, profileEndKm: number): number | null {
  const samples = data.elevationSamples
  if (samples.length < 2) {
    return null
  }
  const official = Number.isFinite(data.stats.ascentM) ? Math.max(0, data.stats.ascentM) : 0
  const rawTotal = cumulativeAscent(samples, profileEndKm)
  if (rawTotal > 0) {
    return (cumulativeAscent(samples, profileKm) / rawTotal) * official
  }
  return Math.min(1, Math.max(0, progress)) * official
}

function timelineCells(labels: ShareLabels, sample: ActivitySample, hasHeartRate: boolean): HudCell[] {
  const last: HudCell = hasHeartRate
    ? {
      label: labels.heartRate,
      value: sample.heartRate === null ? '--' : String(Math.round(sample.heartRate)),
      unit: 'bpm',
    }
    : {
      label: labels.speed,
      value: formatVideoSpeed(sample.speedKmh),
      unit: 'km/h',
    }
  return [
    {
      label: labels.time,
      value: formatShareDuration(sample.elapsedSec),
      unit: '',
    },
    {
      label: labels.pace,
      value: formatVideoPace(sample.paceSecPerKm),
      unit: '/km',
    },
    last,
  ]
}
