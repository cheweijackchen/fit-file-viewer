import { FLYOVER_DEFAULT_CAMERA_DISTANCE } from '../flyover/constants'
import { createFlyoverRenderer } from '../flyover/flyoverRenderer'
import type { VideoTemplate } from '../types'

const FLYOVER_DURATION = {
  minMs: 10_000,
  maxMs: 30_000,
  stepMs: 1000,
  defaultMs: 15_000,
}

const FLYOVER_VIDEO_SIZE = {
  width: 1080,
  height: 1920 
}

/** 3D terrain flyover: the camera trails a point moving along the route (prototype: no overlays yet). */
export const flyoverTemplate: VideoTemplate = {
  id: 'flyover',
  size: FLYOVER_VIDEO_SIZE,
  fps: 30,
  duration: FLYOVER_DURATION,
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
    size: FLYOVER_VIDEO_SIZE,
  }),
}
