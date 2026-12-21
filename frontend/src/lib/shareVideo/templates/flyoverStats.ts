import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import type { FlyoverStatsLayout } from '../flyover/flyoverStatsLayout'
import { createFlyoverStatsOverlay } from '../flyover/flyoverStatsOverlay'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import type { ShareVideoTemplateId, VideoTemplate } from '../types'

/** The flyover with the title and live stats over the map; the three variants differ only in layout. */
function createFlyoverStatsTemplate(id: ShareVideoTemplateId, layout: FlyoverStatsLayout): VideoTemplate {
  const createOverlay = createFlyoverStatsOverlay(layout)
  return {
    id,
    size: FLYOVER_VIDEO_SIZE,
    fps: 30,
    duration: FLYOVER_DURATION,
    defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
    requirements: ['track'],
    // The text is always white with a shadow over the map, so the text color control would do nothing: no background controls.
    showsText: true,
    supportsTrackPosition: false,
    supportsBackground: false,
    supportsCameraDistance: true,
    createRenderer: (data, options) => createFlyoverRenderer({
      data,
      options: {
        ...options,
        durationMs: Math.min(FLYOVER_DURATION.maxMs, Math.max(FLYOVER_DURATION.minMs, options.durationMs)),
        cameraDistance: options.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE,
      },
      size: FLYOVER_VIDEO_SIZE,
      createOverlay,
    }),
  }
}

export const flyoverStatsTopTemplate = createFlyoverStatsTemplate('flyoverStatsTop', 'top')
export const flyoverStatsBottomTemplate = createFlyoverStatsTemplate('flyoverStatsBottom', 'bottom')
export const flyoverStatsSideTemplate = createFlyoverStatsTemplate('flyoverStatsSide', 'side')
