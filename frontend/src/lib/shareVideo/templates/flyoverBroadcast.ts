import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { createFlyoverBroadcastOverlay } from '../flyover/broadcastOverlay'
import { FLYOVER_BROADCAST_MAX_STATS, FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { broadcastFraming } from '../flyover/framing'
import type { VideoTemplate } from '../types'

const createOverlay = createFlyoverBroadcastOverlay()

/** The flyover with sports-broadcast cards: elapsed-time tag, 2D minimap and a slanted name plate with live stats. */
export const flyoverBroadcastTemplate: VideoTemplate = {
  id: 'flyoverBroadcast',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track'],
  // The cards use the track color and the shared overlay text color, so there are no background controls; the plate shows the title.
  showsText: true,
  maxStats: FLYOVER_BROADCAST_MAX_STATS,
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
    size: options.frameSize ?? FLYOVER_VIDEO_SIZE,
    framing: broadcastFraming,
    createOverlay,
  }),
}
