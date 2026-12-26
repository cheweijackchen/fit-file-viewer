import { createOverlaySampler } from './flyoverOverlayKit'
import type { ShareRenderData } from '../../shareImage/types'
import { createLiveStats, type StatLayer, type StatReservation } from '../liveStats'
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
  const { series, segmentAt, segments, closing } = createOverlaySampler(data, durationMs, options)
  const liveStats = createLiveStats(stats, options.labels, series)
  return {
    stats,
    reservations: liveStats.reservations,
    layersAt(tMs, progress) {
      return liveStats.frameAt({
        started: tMs >= segments.introEnd,
        finished: tMs >= closing.startMs,
        segment: segmentAt(progress, tMs),
        swap: phaseProgress(tMs, closing.startMs, closing.endMs),
      })
    },
  }
}
