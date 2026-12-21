import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

/** Something drawn over the flyover map (title, stats…); the renderer calls it after the map and the marker. */
export interface FlyoverOverlay {
  /** `progress` = share (0..1) of the route the camera has flown at `tMs`. Coordinates are the video's own units. */
  draw: (ctx: VideoContext2D, tMs: number, progress: number) => void;
}

export interface FlyoverOverlayParams {
  data: ShareRenderData;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  durationMs: number;
}

export type FlyoverOverlayFactory = (params: FlyoverOverlayParams) => FlyoverOverlay
