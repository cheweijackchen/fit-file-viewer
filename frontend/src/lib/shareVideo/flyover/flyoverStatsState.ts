import { computeFlyoverSegments } from './flyoverTimeline'
import { toLocal, createLocalFrame } from './geo'
import type { ShareRenderData } from '../../shareImage/types'
import { createActivitySeries } from '../activitySeries'
import { createLiveStats, type StatLayer, type StatReservation } from '../liveStats'
import { createPathProgress } from '../pathProgress'
import { type KeyedStatItem, resolveKeyedStats } from '../templates/routeAnimation'
import { phaseProgress } from '../timeline'
import type { ShareVideoOptions } from '../types'

export interface FlyoverStatsState {
  /** The selected stats with their final (average) values, in display order. */
  stats: KeyedStatItem[];
  /** Widest text of every stat, so its layout can stay put while the values change. */
  reservations: StatReservation[];
  /** Text layers of every stat at `tMs`, `progress` being the share of the route already flown (0..1). */
  layersAt: (tMs: number, progress: number) => StatLayer[][];
}

/** Local meters of the GPS track, in the same projection as the flyover route, so distance fractions match it. */
function projectTrack(data: ShareRenderData) {
  const { trackPoints } = data
  if (trackPoints.length === 0) {
    return []
  }
  const frame = createLocalFrame(trackPoints[0].lat, trackPoints[0].lng)
  return trackPoints.map(p => toLocal(p.lat, p.lng, frame))
}

/**
 * Pure per-frame state of the live stats of a flyover (no canvas, no WebGL): counting up while the camera follows the
 * point, instant → average cross-fade during the outro, the final values afterwards.
 */
export function createFlyoverStatsState(
  data: ShareRenderData,
  options: ShareVideoOptions,
  durationMs: number,
): FlyoverStatsState {
  const stats = resolveKeyedStats(data, options)
  const series = data.timeline && data.timeline.length === data.trackPoints.length
    ? createActivitySeries(data.timeline, {
      distanceKm: data.stats.distanceKm,
      durationSec: data.stats.durationSec,
      ascentM: data.stats.ascentM,
      maxElevationM: data.stats.maxElevationM,
    })
    : null
  const liveStats = createLiveStats(stats, options.labels, series)
  const path = createPathProgress(projectTrack(data))
  const segments = computeFlyoverSegments(durationMs)
  return {
    stats,
    reservations: liveStats.reservations,
    layersAt(tMs, progress) {
      return liveStats.frameAt({
        started: tMs >= segments.introEnd,
        finished: tMs >= segments.travelEnd,
        segment: path.segmentAt(progress),
        swap: phaseProgress(tMs, segments.travelEnd, segments.outroEnd),
      })
    },
  }
}
