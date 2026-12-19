import type { ShareFonts, ShareLabels, ShareRenderData } from '../shareImage/types'

export const SHARE_VIDEO_TEMPLATE_IDS = ['routeReveal'] as const
export type ShareVideoTemplateId = typeof SHARE_VIDEO_TEMPLATE_IDS[number]

export type ShareStatKey =
  | 'distance'
  | 'ascent'
  | 'duration'
  | 'pace'
  | 'speed'
  | 'avgHeartRate'
  | 'maxElevation'

/** Background image placement. `zoom` ≥ 1 relative to "cover"; center = image point (0..1) shown at the frame center. */
export interface BackgroundTransform {
  zoom: number;
  centerX: number;
  centerY: number;
}

export type VideoBackground =
  | { kind: 'light'; }
  | { kind: 'dark'; }
  | {
    kind: 'image';
    image: CanvasImageSource;
    imageWidth: number;
    imageHeight: number;
    transform: BackgroundTransform;
  }

export type VideoBackgroundKind = VideoBackground['kind']

export interface VideoBackgroundColors {
  light: string;
  dark: string;
}

/** Resolved (concrete) colors and fonts, same idea as ShareDrawOptions. */
export interface ShareVideoOptions {
  /** Travelled route, start dot and marker ring/glow. */
  trackColor: string;
  textColor: string;
  /** Fill of the marker center. */
  markerColor: string;
  /** Muted base route stroke, per background kind so it reads on each. */
  baseRouteColors: Record<VideoBackgroundKind, string>;
  backgroundColors: VideoBackgroundColors;
  fonts: ShareFonts;
  labels: ShareLabels;
  /** Optional title line; null = hidden. */
  title: string | null;
  background: VideoBackground;
  statKeys: ShareStatKey[];
}

export type VideoRequirement = 'track'

export type VideoContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface VideoFrameRenderer {
  /** Pure function of the precomputed state and `tMs`; clamps `tMs` into [0, durationMs]. */
  drawFrame: (ctx: VideoContext2D, tMs: number) => void;
}

export interface VideoTemplate {
  id: ShareVideoTemplateId;
  size: { width: number; height: number; };
  fps: number;
  durationMs: number;
  requirements: readonly VideoRequirement[];
  createRenderer: (data: ShareRenderData, options: ShareVideoOptions) => VideoFrameRenderer;
}
