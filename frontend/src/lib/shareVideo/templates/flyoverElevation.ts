import { FLYOVER_DURATION, FLYOVER_VIDEO_SIZE } from './flyover'
import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createElevationRibbonOverlay } from '../flyover/elevationRibbonOverlay'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { elevationFraming } from '../flyover/framing'
import type { VideoTemplate } from '../types'

const createOverlay = createElevationRibbonOverlay()

/** The flyover with the title on top and a live elevation profile card at the bottom. */
export const flyoverElevationTemplate: VideoTemplate = {
  id: 'flyoverElevation',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
  defaultDurationMs: data => getFlyoverDefaultDurationMs(data.stats.distanceKm),
  requirements: ['track', 'elevation'],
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
    framing: elevationFraming,
    createOverlay,
  }),
}
