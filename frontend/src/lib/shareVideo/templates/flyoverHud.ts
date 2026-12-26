import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { hudFraming } from '../flyover/framing'
import { createFlyoverHudOverlay } from '../flyover/hudOverlay'
import type { VideoTemplate } from '../types'

const createOverlay = createFlyoverHudOverlay()

/** The flyover with a flight-instrument HUD over the map: altitude tape, compass, distance bar, marker frame, readouts. */
export const flyoverHudTemplate: VideoTemplate = {
  id: 'flyoverHud',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track'],
  // The HUD has no title and takes its colors from the track color, so the text and background controls would do nothing.
  showsText: false,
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
    framing: hudFraming,
    createOverlay,
  }),
}
