import type { Rect } from './labelLayout'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, VideoContext2D } from '../types'

/** Something drawn over the flyover map (title, stats…); the renderer calls it after the map and the marker. */
export interface FlyoverOverlay {
  /** Coordinates are the video's own units. */
  draw: (ctx: VideoContext2D, tMs: number, frame: FlyoverOverlayFrame) => void;
  /** The areas it covers at `tMs` (video units), which map labels keep out of. `ctx` is only used to measure text. */
  occupied?: (ctx: VideoContext2D, tMs: number) => Rect[];
}

/** What the renderer knows about the camera at the drawn instant. */
export interface FlyoverOverlayFrame {
  /** Share (0..1) of the route the camera has flown at `tMs`. */
  progress: number;
  /** Compass heading the camera faces, [0, 360). */
  bearingDeg: number;
  /** Visibility (0..1) of the moving point: 0 while terrain hides it, so anything drawn around it should fade with it. */
  markerAlpha: number;
}

export interface FlyoverOverlayParams {
  data: ShareRenderData;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  durationMs: number;
}

export type FlyoverOverlayFactory = (params: FlyoverOverlayParams) => FlyoverOverlay
