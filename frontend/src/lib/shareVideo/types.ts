import type { ShareFonts, ShareLabels, ShareRenderData } from '../shareImage/types'

export const SHARE_VIDEO_TEMPLATE_IDS = ['routeReveal', 'routeRevealIcons', 'routeOnly', 'flyover', 'flyoverStatsTop', 'flyoverStatsBottom', 'flyoverStatsSide'] as const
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

/** A point in preview (CSS) pixels, relative to the preview element's top-left. */
export interface PreviewPoint {
  x: number;
  y: number;
}

/** Size of the preview element in CSS pixels. */
export interface PreviewSize {
  width: number;
  height: number;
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

/** Vertical placement of the route in templates that support it (see VideoTemplate.supportsTrackPosition). */
export type VideoTrackPosition = 'top' | 'center' | 'bottom'

/** How far the flyover camera trails behind the moving point. */
export type FlyoverCameraDistance = 'near' | 'standard' | 'far' | 'extraFar'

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
  /** Total video length; the renderer clamps it into the template's `duration` range. */
  durationMs: number;
  /** Only read by templates with `supportsTrackPosition`; absent = 'center'. */
  trackPosition?: VideoTrackPosition;
  /** Only read by templates with `supportsCameraDistance`; absent = 'standard'. */
  cameraDistance?: FlyoverCameraDistance;
}

/** Selectable total video length of a template. */
export interface VideoDurationRange {
  minMs: number;
  maxMs: number;
  stepMs: number;
  defaultMs: number;
  /** Slider tick marks in seconds; absent = the editor's default ticks. */
  marksSeconds?: readonly number[];
}

export type VideoRequirement = 'track'

export type VideoContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface VideoFrameRenderer {
  /** Total length this renderer was built for. */
  durationMs: number;
  /** Pure function of the precomputed state and `tMs`; clamps `tMs` into [0, durationMs]. */
  drawFrame: (ctx: VideoContext2D, tMs: number) => void;
  /**
   * Optional async step awaited by the exporter before every `drawFrame` (e.g. wait for map tiles).
   * Renderers without it are purely synchronous.
   */
  prepareFrame?: (tMs: number) => Promise<void>;
  /**
   * Warms up whatever a smooth preview needs (e.g. map tiles along the whole camera path) before it plays.
   * `size` is the pixel size the preview draws at; `onProgress` gets 0..1. Resolves when done (also when
   * something could not be loaded: the preview then just plays); rejects with an AbortError when `signal` aborts.
   */
  preload?: (options: { size: { width: number; height: number; }; signal: AbortSignal; onProgress: (ratio: number) => void; }) => Promise<void>;
  /**
   * Loads whatever `drawThumbnail` needs beyond the simple version (e.g. map tiles). Resolves once the richer
   * thumbnail can be drawn; rejects if it cannot, in which case the simple version stays.
   */
  loadThumbnail?: () => Promise<void>;
  /** Cheap stand-in for `drawFrame(ctx, durationMs)` used for carousel thumbnails (no heavy resources). */
  drawThumbnail?: (ctx: VideoContext2D) => void;
  /** Releases resources held by the renderer (e.g. a WebGL map). The renderer may be drawn again afterwards. */
  dispose?: () => void;
}

export interface VideoTemplate {
  id: ShareVideoTemplateId;
  size: { width: number; height: number; };
  fps: number;
  duration: VideoDurationRange;
  /** Default length for this activity (e.g. longer for longer routes); absent = `duration.defaultMs`. */
  defaultDurationMs?: (data: ShareRenderData) => number;
  requirements: readonly VideoRequirement[];
  /** Draws a title / stats text (false = the title, stats and text color controls are irrelevant). */
  showsText: boolean;
  /** Reads `ShareVideoOptions.trackPosition`. */
  supportsTrackPosition: boolean;
  /** Draws its own backdrop, so the light / dark / photo background controls do not apply. */
  supportsBackground: boolean;
  /** Reads `ShareVideoOptions.cameraDistance`. */
  supportsCameraDistance: boolean;
  createRenderer: (data: ShareRenderData, options: ShareVideoOptions) => VideoFrameRenderer;
}

/** Why (or whether) this environment can encode share videos. */
export type ShareVideoCapability = 'supported' | 'insecure-context' | 'no-webcodecs' | 'config-unsupported'
