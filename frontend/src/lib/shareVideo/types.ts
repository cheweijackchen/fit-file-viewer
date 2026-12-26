import type { CameraOrbit, CameraViewLayout, CameraViewValues, FlyoverCameraView } from './flyover/cameraViews'
import type { FlyoverViewCamera } from './flyover/flyoverCamera'
import type { VideoSize } from './videoSize'
import type { ShareFonts, ShareLabels, ShareRenderData } from '../shareImage/types'

export const SHARE_VIDEO_TEMPLATE_IDS = ['routeReveal', 'routeRevealIcons', 'routeOnly', 'flyover', 'flyoverStats', 'flyoverElevation', 'flyoverHud', 'flyoverPulse', 'flyoverBroadcast'] as const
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
    /** 0 (sharp, default) .. 1 (strongest). */
    blur?: number;
  }

export type VideoBackgroundKind = VideoBackground['kind']

export interface VideoBackgroundColors {
  light: string;
  dark: string;
}

/** Vertical placement of the route in templates that support it (see VideoTemplate.supportsTrackPosition). */
export type VideoTrackPosition = 'top' | 'center' | 'bottom'

/** Where a template with `VideoTemplate.statsLayouts` puts its stats. */
export type StatsPosition = 'top' | 'bottom' | 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'

/** How a stats overlay lays its stats out: one horizontal row, or one column along a side. */
export type StatsArrangement = 'row' | 'column'

/** Shift of the stats block from its anchored position, in template units; positive y = down. */
export interface StatsOffset {
  x: number;
  y: number;
}

/** The offsets a stats block can take on each axis, `[min, max]` with min ≤ 0 ≤ max (canvas units, positive y = down). */
export interface StatsOffsetBounds {
  x: readonly [min: number, max: number];
  y: readonly [min: number, max: number];
}

/** How far the flyover camera trails behind the moving point. */
export type FlyoverCameraDistance = 'near' | 'standard' | 'far' | 'extraFar'

/** 'auto' = the follow shot that avoids terrain; 'overhead' = straight down on the moving point while travelling. */
export type FlyoverCameraMode = 'auto' | 'overhead'

/** Shape of the flyover's moving point; the arrow points along the direction of travel. */
export type FlyoverMarkerStyle = 'dot' | 'arrow'

/** What the flyover map draws under the route: satellite imagery or a vector street map. */
export type FlyoverBaseMap = 'satellite' | 'standard'

/** The flyover parts around the travel; the travel itself takes whatever they leave. */
export type FlyoverPartId = 'intro' | 'outro' | 'flat' | 'hold'
/** Seconds of each of those parts; 0 = the part is left out. */
export type FlyoverPartSeconds = Record<FlyoverPartId, number>
/** Language of the names drawn on the flyover map. */
export type MapLabelLanguage = 'zh' | 'en'
/** How the moving point advances: evenly along the route, or following the activity's own clock. */
export type FlyoverTravelPacing = 'distance' | 'time'

/** Resolved (concrete) colors and fonts, same idea as ShareDrawOptions. */
export interface ShareVideoOptions {
  /** Flyover templates only: logical size of the frame (see `FRAME_SIZES`); absent = 9:16. */
  frameSize?: VideoSize;
  /** Travelled route, start dot and marker ring/glow. */
  trackColor: string;
  textColor: string;
  /** Fill of the marker center. */
  markerColor: string;
  /** Title / stats text drawn over a map or photo (not the background-dependent `textColor`). */
  overlayTextColor: string;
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
  /** Flyover follow pitch in degrees from straight down; absent = 65. When set, the sky is drawn too. */
  cameraPitchDeg?: number;
  /** Flyover templates only; an absent part keeps its default length. */
  flyoverParts?: Partial<FlyoverPartSeconds>;
  /** Flyover templates only; absent = 'distance'. 'time' needs a timeline, else it falls back to 'distance'. */
  travelPacing?: FlyoverTravelPacing;
  /** Flyover templates only; absent = 'auto'. */
  cameraMode?: FlyoverCameraMode;
  /** Flyover templates only: custom camera views; absent = none. Later changes go through `setCameraViews`. */
  cameraViews?: readonly FlyoverCameraView[];
  /** Flyover templates only; absent = 'satellite'. */
  baseMap?: FlyoverBaseMap;
  /** Flyover templates only: vertical stretch of the 3D terrain, 0 = flat; absent = 1.5. */
  terrainExaggeration?: number;
  /** Flyover templates only: part of the basemap (style or tiles) could not be loaded. */
  onBaseMapError?: () => void;
  /** Flyover templates only: names and elevations of the peaks around the route; absent = none. */
  peakLabels?: boolean;
  /** Flyover templates only: place names over satellite imagery (the standard map has its own); absent = none. */
  placeNames?: boolean;
  /** Flyover templates only: contour lines with elevation figures; absent = none. */
  contourLines?: boolean;
  /** Flyover templates only: language of those names; absent = 'en'. */
  labelLanguage?: MapLabelLanguage;
  /** Flyover templates only: names or contour lines could not be loaded (the video is made without them). */
  onOverlayError?: () => void;
  /** Flyover templates only: multiplies the route line widths; absent = 1. */
  trackWidthScale?: number;
  /** Flyover templates only: false hides the part of the route not travelled yet; absent = shown. */
  showRemainingRoute?: boolean;
  /** Flyover templates only; absent = 'dot'. */
  markerStyle?: FlyoverMarkerStyle;
  /** Flyover templates only: multiplies the marker size; absent = 1. */
  markerScale?: number;
  /** Only read by templates with `statsLayouts`; absent or unknown = 'row'. */
  statsArrangement?: StatsArrangement;
  /** Only read by templates with `statsLayouts`; absent or not allowed for the arrangement = its first position. */
  statsPosition?: StatsPosition;
  /** Only read by templates with `statsLayouts`; absent = no shift. Limited to the frame at draw time. */
  statsOffset?: StatsOffset;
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

/** What the activity must have for a template to be offered: a GPS track, an elevation profile. */
export type VideoRequirement = 'track' | 'elevation'

export type VideoContext2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** A camera orbiting a ground point, like the flyover's own (see FlyoverCameraState); the ground height is looked up. */
export interface StageView {
  target: { lng: number; lat: number; };
  distanceM: number;
  bearingDeg: number;
  /** Degrees from straight down. */
  pitchDeg: number;
  aimOffsetDeg: number;
}

/** A canvas larger than the video frame: the map fills all of it, the frame is the part that gets exported. Canvas pixels. */
export interface VideoStage {
  width: number;
  height: number;
  /** Has the template's aspect ratio and shares its center with the stage. */
  frame: { x: number; y: number; width: number; height: number; };
  /** Looks around freely instead of through the video's camera; title and stats are then left out. */
  view?: StageView | null;
  /** Replaces the orbit of the video's camera (a custom view being adjusted); title and stats are kept. */
  adjust?: CameraOrbit;
}

export interface VideoFrameRenderer {
  /** Total length this renderer was built for. */
  durationMs: number;
  /** Pure function of the precomputed state and `tMs`; clamps `tMs` into [0, durationMs]. */
  drawFrame: (ctx: VideoContext2D, tMs: number) => void;
  /** False while `drawFrame` still draws a stand-in for a map that is loading; absent = always ready. */
  isReady?: () => boolean;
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
  /**
   * Preview only: draws `tMs` with the map filling the whole stage. Inside `stage.frame` the picture matches `drawFrame`.
   * `ctx` must be untransformed. Returns false while the map is not available yet (a placeholder was drawn).
   */
  drawStage?: (ctx: VideoContext2D, tMs: number, stage: VideoStage) => boolean;
  /** Flyover only: replaces the custom camera views in place. Draws nothing; redraw on a later frame. */
  setCameraViews?: (views: readonly FlyoverCameraView[]) => void;
  /** Flyover only: where the views are on the timeline, and which do not fit this video. */
  cameraViewLayout?: () => CameraViewLayout;
  /** Flyover only: calls `listener` when the camera is built again with newly loaded terrain. */
  subscribeCamera?: (listener: () => void) => () => void;
  /** Flyover only: see `FlyoverCamera.viewValuesAt` and `viewCameraAt`. */
  viewValuesAt?: (tMs: number, orbit: CameraOrbit, current?: CameraViewValues) => CameraViewValues | null;
  viewCameraAt?: (tMs: number, views: readonly FlyoverCameraView[]) => FlyoverViewCamera | null;
  /** The video's own camera at `tMs`, as the starting point for a free `VideoStage.view`. */
  viewAt?: (tMs: number) => StageView;
  /** Releases resources held by the renderer (e.g. a WebGL map). The renderer may be drawn again afterwards. */
  dispose?: () => void;
}

export interface VideoTemplate {
  id: ShareVideoTemplateId;
  /** Logical size: what the renderer draws in. */
  size: VideoSize;
  /** Pixel size of the encoded video, same shape as `size`; absent = `size`. */
  outputSize?: VideoSize;
  fps: number;
  duration: VideoDurationRange;
  /** Default length for this activity (e.g. longer for longer routes); absent = `duration.defaultMs`. */
  defaultDurationMs?: (data: ShareRenderData) => number;
  requirements: readonly VideoRequirement[];
  /** Draws a title (false = the title and text color controls are irrelevant). The stats picker follows `maxStats`. */
  showsText: boolean;
  /**
   * How many of the user's picked stats (`ShareVideoOptions.statKeys`) the template draws at most; the stats picker is
   * shown only when it is set and offers that many. Absent = the template draws no picked stats.
   */
  maxStats?: number;
  /** Reads `ShareVideoOptions.trackPosition`. */
  supportsTrackPosition: boolean;
  /**
   * Arrangements the user can choose for the stats, each with its allowed positions (the first of each is the default);
   * absent = no stats controls. Reads `ShareVideoOptions.statsArrangement`, `statsPosition` and `statsOffset`.
   */
  statsLayouts?: Record<StatsArrangement, readonly StatsPosition[]>;
  /** Draws its own backdrop, so the light / dark / photo background controls do not apply. */
  supportsBackground: boolean;
  /** Reads `ShareVideoOptions.cameraDistance`. */
  supportsCameraDistance: boolean;
  /**
   * How far the stats block can be moved from its anchored position for these inputs (the offset in `options` is ignored).
   * Measures text, so call it only once the fonts are loaded. Only for templates with `statsLayouts`.
   */
  statsOffsetBounds?: (data: ShareRenderData, options: ShareVideoOptions) => StatsOffsetBounds;
  createRenderer: (data: ShareRenderData, options: ShareVideoOptions) => VideoFrameRenderer;
}

/** Why (or whether) this environment can encode share videos. */
export type ShareVideoCapability = 'supported' | 'insecure-context' | 'no-webcodecs' | 'config-unsupported'
