import type { ShareColor, ShareFonts, ShareRenderData } from '@/lib/shareImage/types'
import {
  FLYOVER_DEFAULT_CAMERA_DISTANCE,
  FLYOVER_DURATION_SECONDS,
  FLYOVER_FOLLOW_PITCH_RANGE,
  FLYOVER_PITCH,
} from '@/lib/shareVideo/flyover/constants'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { getAvailableStatKeys, getDefaultStatKeys, limitStatKeys } from '@/lib/shareVideo/statSelection'
import type {
  FlyoverCameraDistance,
  FlyoverCameraMode,
  FlyoverMarkerStyle,
  ShareStatKey,
  StatsArrangement,
  StatsPosition,
} from '@/lib/shareVideo/types'

export const TRAIL_STORY_TEMPLATE_IDS = [
  'flyover',
  'flyoverStats',
  'flyoverElevation',
  'flyoverHud',
  'flyoverPulse',
  'flyoverBroadcast',
] as const
export type TrailStoryTemplateId = typeof TRAIL_STORY_TEMPLATE_IDS[number]

export type TrailStoryFontFamily = 'default' | 'serif' | 'mono'
export type TrailStoryLevel = 1 | 2 | 3 | 4 | 5
export type TrailStoryFps = 30 | 60

export interface TrailStorySettings {
  durationMs: number;
  templateId: TrailStoryTemplateId;
  trackColor: ShareColor;
  trackWidthLevel: TrailStoryLevel;
  showRemainingRoute: boolean;
  markerStyle: FlyoverMarkerStyle;
  markerSizeLevel: TrailStoryLevel;
  fontFamily: TrailStoryFontFamily;
  showTitle: boolean;
  title: string;
  /** Null = the route's own default stats (see `resolveTrailStatKeys`). */
  statKeys: ShareStatKey[] | null;
  statsArrangement: StatsArrangement;
  statsPosition: StatsPosition;
  cameraMode: FlyoverCameraMode;
  cameraDistance: FlyoverCameraDistance;
  /** Follow pitch in degrees from straight down; kept but unused while `cameraMode` is 'overhead'. */
  cameraPitchDeg: number;
  fps: TrailStoryFps;
}

export const DEFAULT_TRAIL_STORY_SETTINGS: TrailStorySettings = {
  durationMs: getFlyoverDefaultDurationMs(0),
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
  statKeys: null,
  statsArrangement: 'row',
  statsPosition: 'bottom',
  cameraMode: 'auto',
  cameraDistance: FLYOVER_DEFAULT_CAMERA_DISTANCE,
  cameraPitchDeg: FLYOVER_PITCH.follow,
  fps: 30,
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

/** The stats actually drawn: the user's pick (or the route's default), without those the route has no value for. */
export function resolveTrailStatKeys(statKeys: ShareStatKey[] | null, data: ShareRenderData): ShareStatKey[] {
  if (statKeys === null) {
    return getDefaultStatKeys(data.stats)
  }
  const available = getAvailableStatKeys(data.stats)
  return limitStatKeys(statKeys.filter(key => available.includes(key)))
}

/** The elevation template needs a profile; a route without one falls back to the stats template. */
export function resolveTrailTemplateId(templateId: TrailStoryTemplateId, data: ShareRenderData): TrailStoryTemplateId {
  return templateId === 'flyoverElevation' && data.elevationSamples.length < 2 ? 'flyoverStats' : templateId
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
