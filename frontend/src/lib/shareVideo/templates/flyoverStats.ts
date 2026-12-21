import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { createFlyoverStatsOverlay } from '../flyover/flyoverStatsOverlay'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { resolveStatsOffset, resolveStatsPlacement, STATS_LAYOUTS } from '../statsPosition'
import type { ShareVideoOptions, VideoTemplate } from '../types'

const createOverlay = createFlyoverStatsOverlay()

function placement(options: ShareVideoOptions) {
  const { arrangement, position } = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
  return {
    statsArrangement: arrangement,
    statsPosition: position 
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
  supportsTrackPosition: false,
  statsLayouts: STATS_LAYOUTS,
  supportsBackground: false,
  supportsCameraDistance: true,
  createRenderer: (data, options) => createFlyoverRenderer({
    data,
    options: {
      ...options,
      ...placement(options),
      durationMs: Math.min(FLYOVER_DURATION.maxMs, Math.max(FLYOVER_DURATION.minMs, options.durationMs)),
      cameraDistance: options.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE,
      statsOffset: resolveStatsOffset(options.statsOffset),
    },
    size: FLYOVER_VIDEO_SIZE,
    createOverlay,
  }),
}
