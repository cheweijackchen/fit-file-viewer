import { TERRAIN_EXAGGERATION } from '@/lib/mapTiles'
import type { ShareColor, ShareFonts, ShareRenderData } from '@/lib/shareImage/types'
import type { FlyoverCameraView } from '@/lib/shareVideo/flyover/cameraViews'
import {
  FLYOVER_DEFAULT_CAMERA_DISTANCE,
  FLYOVER_DEFAULT_PART_SECONDS,
  FLYOVER_DURATION_SECONDS,
  FLYOVER_FOLLOW_PITCH_RANGE,
  FLYOVER_PART_RANGES,
  FLYOVER_PART_STEP_SECONDS,
  FLYOVER_PITCH,
} from '@/lib/shareVideo/flyover/constants'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { hasHeartRate } from '@/lib/shareVideo/flyover/pulseReadout'
import { hasTravelTimes } from '@/lib/shareVideo/flyover/travelPacing'
import { getAvailableStatKeys, getDefaultStatKeys, limitStatKeys } from '@/lib/shareVideo/statSelection'
import type {
  FlyoverBaseMap,
  FlyoverCameraDistance,
  FlyoverCameraMode,
  FlyoverMarkerStyle,
  FlyoverPartId,
  FlyoverPartSeconds,
  FlyoverTravelPacing,
  ShareStatKey,
  StatsArrangement,
  StatsPosition,
} from '@/lib/shareVideo/types'
import type { VideoAspect, VideoQuality } from '@/lib/shareVideo/videoSize'

export const TRAIL_STORY_TEMPLATE_IDS = [
  'flyover',
  'flyoverStats',
  'flyoverElevation',
  'flyoverHud',
  'flyoverPulse',
  'flyoverBroadcast',
] as const
export type TrailStoryTemplateId = typeof TRAIL_STORY_TEMPLATE_IDS[number]

/** Templates that draw stat labels (the others draw only the route, numbers, units or the title). */
const LABELLED_TEMPLATE_IDS: readonly TrailStoryTemplateId[] = ['flyoverStats', 'flyoverHud', 'flyoverPulse', 'flyoverBroadcast']

export function hasTrailTemplateLabels(templateId: TrailStoryTemplateId): boolean {
  return LABELLED_TEMPLATE_IDS.includes(templateId)
}

export type TrailStoryFontFamily = 'default' | 'serif' | 'mono'
export type TrailStoryLevel = 1 | 2 | 3 | 4 | 5
export type TrailStoryFps = 30 | 60
export const TRAIL_STORY_FPS_OPTIONS: readonly TrailStoryFps[] = [30, 60]
/** A part switched off keeps its length, so switching it back on restores it. */
export type TrailStoryTimelineParts = Record<FlyoverPartId, { enabled: boolean; seconds: number; }>

export interface TrailStorySettings {
  durationMs: number;
  timelineParts: TrailStoryTimelineParts;
  /** Kept as picked; a route without times plays by distance (see `resolveTrailTravelPacing`). */
  travelPacing: FlyoverTravelPacing;
  templateId: TrailStoryTemplateId;
  trackColor: ShareColor;
  trackWidthLevel: TrailStoryLevel;
  showRemainingRoute: boolean;
  markerStyle: FlyoverMarkerStyle;
  markerSizeLevel: TrailStoryLevel;
  fontFamily: TrailStoryFontFamily;
  showTitle: boolean;
  title: string;
  /** Labels drawn in the video follow the interface language instead of English. Not the map names' language. */
  labelsInInterfaceLanguage: boolean;
  /** Null = the route's own default stats (see `resolveTrailStatKeys`). */
  statKeys: ShareStatKey[] | null;
  statsArrangement: StatsArrangement;
  statsPosition: StatsPosition;
  cameraMode: FlyoverCameraMode;
  cameraDistance: FlyoverCameraDistance;
  /** Follow pitch in degrees from straight down; kept but unused while `cameraMode` is 'overhead'. */
  cameraPitchDeg: number;
  /** Custom camera views of the route on screen; cleared with it. */
  cameraViews: readonly FlyoverCameraView[];
  aspect: VideoAspect;
  quality: VideoQuality;
  fps: TrailStoryFps;
  baseMap: FlyoverBaseMap;
  terrainEnabled: boolean;
  /** Kept while the terrain is off, so switching it back on restores it. */
  terrainExaggeration: number;
  peakLabels: boolean;
  /** Only used over satellite imagery; the standard map has its own place names. */
  placeNames: boolean;
  contourLines: boolean;
}

export const TERRAIN_EXAGGERATION_RANGE = {
  min: 1,
  max: 3,
  step: 0.1,
}

function defaultPart(id: FlyoverPartId) {
  return {
    enabled: true,
    seconds: FLYOVER_DEFAULT_PART_SECONDS[id],
  }
}

export const DEFAULT_TIMELINE_PARTS: TrailStoryTimelineParts = {
  intro: defaultPart('intro'),
  outro: defaultPart('outro'),
  flat: defaultPart('flat'),
  hold: defaultPart('hold'),
}

export const DEFAULT_TRAIL_STORY_SETTINGS: TrailStorySettings = {
  durationMs: getFlyoverDefaultDurationMs(0),
  timelineParts: DEFAULT_TIMELINE_PARTS,
  travelPacing: 'distance',
  templateId: 'flyover',
  trackColor: {
    kind: 'preset',
    id: 'brand',
  },
  trackWidthLevel: 3,
  showRemainingRoute: true,
  markerStyle: 'dot',
  markerSizeLevel: 3,
  fontFamily: 'default',
  showTitle: true,
  title: '',
  labelsInInterfaceLanguage: false,
  statKeys: null,
  statsArrangement: 'row',
  statsPosition: 'bottom',
  cameraMode: 'auto',
  cameraDistance: FLYOVER_DEFAULT_CAMERA_DISTANCE,
  cameraPitchDeg: FLYOVER_PITCH.follow,
  cameraViews: [],
  aspect: '9:16',
  quality: '1080p',
  fps: 30,
  baseMap: 'satellite',
  terrainEnabled: true,
  terrainExaggeration: TERRAIN_EXAGGERATION,
  peakLabels: false,
  placeNames: false,
  contourLines: false,
}

export const TRACK_WIDTH_SCALES: Record<TrailStoryLevel, number> = {
  1: 0.5,
  2: 0.75,
  3: 1,
  4: 1.4,
  5: 1.8,
}

export const MARKER_SCALES: Record<TrailStoryLevel, number> = {
  1: 0.6,
  2: 0.8,
  3: 1,
  4: 1.3,
  5: 1.6,
}

export function clampDurationMs(durationMs: number): number {
  if (!Number.isFinite(durationMs)) {
    return DEFAULT_TRAIL_STORY_SETTINGS.durationMs
  }
  return Math.min(FLYOVER_DURATION_SECONDS.max * 1000, Math.max(FLYOVER_DURATION_SECONDS.min * 1000, durationMs))
}

export function clampLevel(level: number): TrailStoryLevel {
  return (Number.isFinite(level) ? Math.min(5, Math.max(1, Math.round(level))) : 3) as TrailStoryLevel
}

export function clampCameraPitchDeg(pitchDeg: number): number {
  if (!Number.isFinite(pitchDeg)) {
    return DEFAULT_TRAIL_STORY_SETTINGS.cameraPitchDeg
  }
  return Math.min(FLYOVER_FOLLOW_PITCH_RANGE.max, Math.max(FLYOVER_FOLLOW_PITCH_RANGE.min, Math.round(pitchDeg)))
}

export function clampTerrainExaggeration(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_TRAIL_STORY_SETTINGS.terrainExaggeration
  }
  const { min, max } = TERRAIN_EXAGGERATION_RANGE
  // One decimal, matching the slider step without floating point leftovers.
  return Math.min(max, Math.max(min, Math.round(value * 10) / 10))
}

/** What the video engine takes: 0 = flat. */
export function resolveTerrainExaggeration({ terrainEnabled, terrainExaggeration }: Pick<TrailStorySettings, 'terrainEnabled' | 'terrainExaggeration'>): number {
  return terrainEnabled ? terrainExaggeration : 0
}

export function clampPartSeconds(id: FlyoverPartId, seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return FLYOVER_DEFAULT_PART_SECONDS[id]
  }
  const { min, max } = FLYOVER_PART_RANGES[id]
  const stepped = Math.round(seconds / FLYOVER_PART_STEP_SECONDS) * FLYOVER_PART_STEP_SECONDS
  return Math.min(max, Math.max(min, stepped))
}

export function clampTimelineParts(parts: TrailStoryTimelineParts): TrailStoryTimelineParts {
  const clamp = (id: FlyoverPartId) => ({
    enabled: parts[id].enabled,
    seconds: clampPartSeconds(id, parts[id].seconds),
  })
  return {
    intro: clamp('intro'),
    outro: clamp('outro'),
    flat: clamp('flat'),
    hold: clamp('hold'),
  }
}

/** What the video engine takes: a part switched off is 0 seconds long. */
export function resolvePartSeconds({ intro, outro, flat, hold }: TrailStoryTimelineParts): FlyoverPartSeconds {
  return {
    intro: intro.enabled ? intro.seconds : 0,
    outro: outro.enabled ? outro.seconds : 0,
    flat: flat.enabled ? flat.seconds : 0,
    hold: hold.enabled ? hold.seconds : 0,
  }
}

/** The pacing actually used: a route without times plays by distance. */
export function resolveTrailTravelPacing(travelPacing: FlyoverTravelPacing, data: ShareRenderData): FlyoverTravelPacing {
  return travelPacing === 'time' && hasTravelTimes(data) ? 'time' : 'distance'
}

/** The stats actually drawn: the user's pick (or the route's default), without those the route has no value for. */
export function resolveTrailStatKeys(statKeys: ShareStatKey[] | null, data: ShareRenderData): ShareStatKey[] {
  if (statKeys === null) {
    return getDefaultStatKeys(data.stats)
  }
  const available = getAvailableStatKeys(data.stats)
  return limitStatKeys(statKeys.filter(key => available.includes(key)))
}

/** The elevation template needs an altitude profile, the pulse template heart rate readings. */
export function isTrailTemplateAvailable(templateId: TrailStoryTemplateId, data: ShareRenderData): boolean {
  switch (templateId) {
    case 'flyoverElevation':
      return data.elevationSamples.length >= 2
    case 'flyoverPulse':
      return hasHeartRate(data)
    default:
      return true
  }
}

/** The template actually used: one the route has no data for falls back to the stats template. */
export function resolveTrailTemplateId(templateId: TrailStoryTemplateId, data: ShareRenderData): TrailStoryTemplateId {
  return isTrailTemplateAvailable(templateId, data) ? templateId : 'flyoverStats'
}

/** Canvas font lists for the chosen style. `base` = the app's own fonts; `monoFamily` = the loaded monospace face. */
export function resolveTrailFonts(fontFamily: TrailStoryFontFamily, base: ShareFonts, monoFamily: string): ShareFonts {
  if (fontFamily === 'serif') {
    const serif = 'Georgia, "Noto Serif TC", "Songti TC", serif'
    return {
      text: serif,
      numeric: serif,
    }
  }
  if (fontFamily === 'mono') {
    const mono = [monoFamily, base.text, 'monospace'].filter(Boolean).join(', ')
    return {
      text: mono,
      numeric: mono,
    }
  }
  return base
}
