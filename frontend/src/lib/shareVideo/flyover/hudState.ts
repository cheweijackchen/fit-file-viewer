import { cumulativeAscent, interpolateElevation } from './hudMath'
import { formatShareDistanceKm, formatShareDuration } from '../../shareImage/format'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'
import { formatVideoPace, formatVideoSpeed } from '../videoStatFormat'

export interface HudCell {
  label: string;
  value: string;
  unit: string;
  /** The widest text this cell can show, to reserve its width so the numbers never shift the layout. */
  widest: string;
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
    : (data.elevationSamples.length > 1 ? cumulativeAscent(data.elevationSamples, profileKm) : null)
  const hasHeartRate = data.stats.avgHeartRate !== null
  return {
    altitudeM,
    distanceKm,
    totalKm,
    ascentM,
    cells: sample
      ? timelineCells(labels, sample, hasHeartRate, data.stats.durationSec)
      : [
        {
          label: labels.distance,
          value: formatShareDistanceKm(distanceKm),
          unit: 'km',
          widest: formatShareDistanceKm(Math.max(totalKm, 0)).replace(/\d/g, '0') 
        },
        ...(ascentM === null
          ? []
          : [{
            label: labels.ascent,
            value: String(Math.round(ascentM)),
            unit: 'm',
            widest: '0000' 
          }]),
      ],
  }
}

function timelineCells(labels: ShareLabels, sample: ActivitySample, hasHeartRate: boolean, durationSec: number): HudCell[] {
  const last: HudCell = hasHeartRate
    ? {
      label: labels.heartRate,
      value: sample.heartRate === null ? '--' : String(Math.round(sample.heartRate)),
      unit: 'bpm',
      widest: '000' 
    }
    : {
      label: labels.speed,
      value: formatVideoSpeed(sample.speedKmh),
      unit: 'km/h',
      widest: '00.0' 
    }
  return [
    {
      label: labels.time,
      value: formatShareDuration(sample.elapsedSec),
      unit: '',
      widest: formatShareDuration(Math.max(durationSec, sample.elapsedSec)).replace(/\d/g, '0')
    },
    {
      label: labels.pace,
      value: formatVideoPace(sample.paceSecPerKm),
      unit: '/km',
      widest: '00:00' 
    },
    last,
  ]
}
