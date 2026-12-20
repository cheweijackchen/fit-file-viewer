import type { VideoTemplate } from '../types'
import {
  createRouteAnimationRenderer,
  ROUTE_VIDEO_DURATION,
  ROUTE_VIDEO_FPS,
  ROUTE_VIDEO_SIZE,
} from './routeAnimation'

/** Route animation only: no title, no stats; the route sits at the top, middle or bottom of the frame. */
export const routeOnlyTemplate: VideoTemplate = {
  id: 'routeOnly',
  size: ROUTE_VIDEO_SIZE,
  fps: ROUTE_VIDEO_FPS,
  duration: ROUTE_VIDEO_DURATION,
  requirements: ['track'],
  showsText: false,
  supportsTrackPosition: true,
  supportsBackground: true,
  supportsCameraDistance: false,
  createRenderer: (data, options) => createRouteAnimationRenderer(data, options, {
    showTitle: false,
    verticalAnchor: options.trackPosition ?? 'center',
  }),
}
