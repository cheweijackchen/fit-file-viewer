import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import type { VideoTemplate } from '../types'

// TODO: placeholder shell, behaves like `flyover` (no overlay) until this template is implemented.
export const flyoverElevationTemplate: VideoTemplate = {
  id: 'flyoverElevation',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track'],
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
    size: FLYOVER_VIDEO_SIZE,
  }),
}
