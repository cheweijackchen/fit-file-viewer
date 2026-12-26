import { interpolateElevation, type OverlaySampler } from './flyoverOverlayKit'
import { cumulativeAscent } from './hudMath'
import { formatShareDistanceKm } from '../../shareImage/format'
import type { ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'
import { createLiveStats, type LiveFrameState, type LiveStats, type StatLayer } from '../liveStats'
import { resolveKeyedStats } from '../templates/routeAnimation'
import { phaseProgress } from '../timeline'
import type { ShareStatKey, ShareVideoOptions } from '../types'

/** What the HUD shows at one moment of the flight. */
export interface HudReadings {
  /** Altitude at the moving point; null when the file has no altitude data. */
  altitudeM: number | null;
  distanceKm: number;
  /** 0 when the activity has no distance; none is shown then. */
  totalKm: number;
  /** Climbed so far; null when it is not known at all. */
  ascentM: number | null;
  /** Text layers of every readout cell. */
  cells: StatLayer[][];
}

/**
 * Returns the readings at video time `tMs`, `progress` being the share (0..1) of the route flown. With a per-point
 * timeline the three cells are live and turn into the activity averages at the end (see createLiveStats); without one
 * they show the distance and ascent reached so far.
 */
export function createHudReadings(
  data: ShareRenderData,
  options: ShareVideoOptions,
  sampler: OverlaySampler,
): (tMs: number, progress: number) => HudReadings {
  const { series, segmentAt, segments, closing } = sampler
  const thirdKey: ShareStatKey = data.stats.avgHeartRate !== null ? 'avgHeartRate' : 'speed'
  const liveStats = series
    ? createLiveStats(resolveKeyedStats(data, {
      ...options,
      statKeys: ['duration', 'pace', thirdKey],
    }), options.labels, series)
    : null
  function liveCells(stats: LiveStats, tMs: number, progress: number): StatLayer[][] {
    const state: LiveFrameState = {
      // The intro already shows the values of the first sample instead of `--`.
      started: true,
      finished: tMs >= closing.startMs,
      segment: segmentAt(progress, tMs),
      swap: phaseProgress(tMs, closing.startMs, closing.endMs),
    }
    const cells = stats.frameAt(state)
    if (!state.finished || tMs >= segments.travelEnd) {
      return cells
    }
    // With nothing after the travel the averages come in while the point still moves; the clock (first cell) runs on.
    const [clock] = stats.frameAt({
      ...state,
      finished: false,
    })
    return [clock, ...cells.slice(1)]
  }
  return (tMs, progress) => {
    const sample = sampler.sampleAt(progress, tMs)
    const readings = resolveHudPosition(data, progress, sample)
    return {
      ...readings,
      cells: liveStats
        ? liveCells(liveStats, tMs, progress)
        : progressCells(options.labels, readings),
    }
  }
}

function resolveHudPosition(
  data: ShareRenderData,
  progress: number,
  sample: ActivitySample | null,
): Omit<HudReadings, 'cells'> {
  const profileEndKm = data.elevationSamples.at(-1)?.distanceKm ?? 0
  const profileKm = progress * profileEndKm
  return {
    altitudeM: sample?.altitudeM ?? interpolateElevation(data.elevationSamples, profileKm),
    distanceKm: sample?.distanceKm ?? (progress * data.stats.distanceKm),
    totalKm: data.stats.distanceKm,
    ascentM: data.stats.ascentM === null
      ? null
      : (sample ? sample.ascentM : profileAscent(data, progress, profileKm, profileEndKm)),
  }
}

/** Cells of an activity without a timeline: only the distance and ascent can be known along the way. */
function progressCells(labels: ShareVideoOptions['labels'], { distanceKm, totalKm, ascentM }: Omit<HudReadings, 'cells'>): StatLayer[][] {
  const distance = totalKm > 0
    ? [{
      label: labels.distance,
      value: formatShareDistanceKm(distanceKm),
      unit: 'km',
    }]
    : []
  const ascent = ascentM === null
    ? []
    : [{
      label: labels.ascent,
      value: String(Math.round(ascentM)),
      unit: 'm',
    }]
  return [...distance, ...ascent].map(item => [{
    item,
    alpha: 1,
  }])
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
  const official = Number.isFinite(data.stats.ascentM) ? Math.max(0, data.stats.ascentM ?? 0) : 0
  const rawTotal = cumulativeAscent(samples, profileEndKm)
  if (rawTotal > 0) {
    return (cumulativeAscent(samples, profileKm) / rawTotal) * official
  }
  return Math.min(1, Math.max(0, progress)) * official
}
