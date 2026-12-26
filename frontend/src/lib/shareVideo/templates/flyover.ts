import { FLYOVER_DEFAULT_CAMERA_DISTANCE, FLYOVER_DURATION_SECONDS } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import { getFlyoverDefaultDurationMs } from '../flyover/flyoverTimeline'
import { bareFraming } from '../flyover/framing'
import type { VideoDurationRange, VideoTemplate } from '../types'

export const FLYOVER_DURATION: VideoDurationRange = {
  minMs: FLYOVER_DURATION_SECONDS.min * 1000,
  maxMs: FLYOVER_DURATION_SECONDS.max * 1000,
  stepMs: FLYOVER_DURATION_SECONDS.step * 1000,
  defaultMs: getFlyoverDefaultDurationMs(0),
  marksSeconds: FLYOVER_DURATION_SECONDS.marks,
}

export const FLYOVER_VIDEO_SIZE = {
  width: 1080,
  height: 1920 
}

/** 3D terrain flyover: the camera trails a point moving along the route (prototype: no overlays yet). */
export const flyoverTemplate: VideoTemplate = {
  id: 'flyover',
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
      cameraDistance: options.cameraDistance ?? FLYOVER_DEFAULT_CAMERA_DISTANCE 
    },
    size: options.frameSize ?? FLYOVER_VIDEO_SIZE,
    framing: bareFraming,
  }),
}
