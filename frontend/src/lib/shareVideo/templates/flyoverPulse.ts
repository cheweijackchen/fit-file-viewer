import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { pulseFraming } from '../flyover/framing'
import { createFlyoverPulseOverlay } from '../flyover/pulseOverlay'
import type { VideoTemplate } from '../types'

const createOverlay = createFlyoverPulseOverlay()

/** The flyover with a heart-rate trace, the live reading and its zone over the map. */
export const flyoverPulseTemplate: VideoTemplate = {
  id: 'flyoverPulse',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track'],
  // Overlay text is white with a shadow over the map: the title control applies, the text color control would not.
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
    size: options.frameSize ?? FLYOVER_VIDEO_SIZE,
    framing: pulseFraming,
    createOverlay,
  }),
}
