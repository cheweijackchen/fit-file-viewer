export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ShareStats {
  distanceKm: number;
  ascentM: number;
  durationSec: number;
  maxElevationM: number | null;
  avgHeartRate: number | null;
  /** Average pace in seconds per km, null when it cannot be computed. */
  avgPaceSecPerKm: number | null;
  /** Average speed in km/h, null when it cannot be computed or is not positive. */
  avgSpeedKmh: number | null;
  activityName: string;
}

export interface ElevationSample {
  distanceKm: number;
  elevationM: number;
}

export interface ElevationProfile {
  points: CanvasPoint[];
  peak: (CanvasPoint & { elevationM: number; }) | null;
}

export const SHARE_TEMPLATE_IDS = [
  'trackOnly',
  'trackStatsColumn',
  'trackStats',
  'trackStatsGrid',
  'trackOverlay',
  'statsColumn',
  'bigNumber',
  'bottomBar',
  'bottomBarLandscape',
  'elevation',
  'trackElevation',
] as const
export type ShareTemplateId = typeof SHARE_TEMPLATE_IDS[number]

/** Display order of the track color presets (the custom swatch comes first in the UI). */
export const SHARE_COLOR_IDS = ['brand', 'white', 'black'] as const
export type ShareColorId = typeof SHARE_COLOR_IDS[number]

/** Foreground color: one of the presets, or an opaque value the user picked at runtime. */
export type ShareColor =
  | { kind: 'preset'; id: ShareColorId; }
  | { kind: 'custom'; value: string; }

/** Text can only be white or black (the track color is free). */
export const SHARE_TEXT_COLOR_IDS = ['white', 'black'] as const
export type ShareTextColorId = typeof SHARE_TEXT_COLOR_IDS[number]

export interface ShareLabels {
  distance: string;
  ascent: string;
  time: string;
  avgPace: string;
  avgSpeed: string;
  avgHeartRate: string;
  maxElevation: string;
}

export interface ShareFonts {
  text: string;
  numeric: string;
}

export interface ShareRenderData {
  stats: ShareStats;
  trackPoints: GeoPoint[];
  elevationSamples: ElevationSample[];
}

export interface ShareDrawOptions {
  /** Resolved CSS color for the track line, start dot and elevation profile. */
  trackColor: string;
  /** Resolved CSS color for every piece of text. */
  textColor: string;
  /** Resolved color contrasting with `textColor`, used for the text shadow on busy templates. */
  shadowColor: string;
  fonts: ShareFonts;
  labels: ShareLabels;
  /** Optional title line (activity name or custom text); null = hidden. */
  title: string | null;
}

export const SHARE_CANVAS_WIDTH = 1080
export const SHARE_CANVAS_HEIGHT = 1920

export const LANDSCAPE_CANVAS_WIDTH = 1920
export const LANDSCAPE_CANVAS_HEIGHT = 1080
