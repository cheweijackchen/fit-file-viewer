import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { createFlyoverStatsOverlay, measureFlyoverStatsBounds } from '../flyover/flyoverStatsOverlay'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { statsFraming } from '../flyover/framing'
import { MAX_SELECTED_STATS } from '../statSelection'
import { resolveStatsOffset, resolveStatsPlacement, STATS_LAYOUTS } from '../statsPosition'
import type { ShareVideoOptions, VideoTemplate } from '../types'

const createOverlay = createFlyoverStatsOverlay()

export function resolveFlyoverStatsPlacement(options: ShareVideoOptions) {
  const { arrangement, position } = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
  return {
    statsArrangement: arrangement,
    statsPosition: position,
    statsOffset: resolveStatsOffset(options.statsOffset),
  }
}

/** The flyover with the title and live stats over the map, arranged as a row or a column. */
export const flyoverStatsTemplate: VideoTemplate = {
  id: 'flyoverStats',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track'],
  // The text is always white with a shadow over the map, so the text color control would do nothing: no background controls.
  showsText: true,
  maxStats: MAX_SELECTED_STATS,
  supportsTrackPosition: false,
  statsLayouts: STATS_LAYOUTS,
  supportsBackground: false,
  supportsCameraDistance: true,
  statsOffsetBounds: (data, options) => measureFlyoverStatsBounds(data, options, options.frameSize ?? FLYOVER_VIDEO_SIZE),
  createRenderer: (data, options) => createFlyoverRenderer({
    data,
    options: {
      ...options,
      ...resolveFlyoverStatsPlacement(options),
      durationMs: Math.min(FLYOVER_DURATION.maxMs, Math.max(FLYOVER_DURATION.minMs, options.durationMs)),
      cameraDistance: options.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE,
    },
    size: options.frameSize ?? FLYOVER_VIDEO_SIZE,
    framing: statsFraming,
    createOverlay,
  }),
}
