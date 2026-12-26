import { LANDSCAPE_CANVAS_HEIGHT, LANDSCAPE_CANVAS_WIDTH, SHARE_CANVAS_HEIGHT, SHARE_CANVAS_WIDTH, type ShareRenderData, type ShareTemplateId } from './types'

export type ShareRequirement = 'track' | 'elevation' | 'stats' | 'distance'

export const SHARE_TEMPLATE_REQUIREMENTS: Record<ShareTemplateId, ShareRequirement> = {
  trackStats: 'track',
  trackStatsColumn: 'track',
  trackStatsGrid: 'track',
  trackOverlay: 'track',
  statsColumn: 'stats',
  bigNumber: 'distance',
  bottomBar: 'stats',
  bottomBarLandscape: 'stats',
  elevation: 'elevation',
  trackElevation: 'track',
  trackOnly: 'track',
}

// trackElevation needs both; listed separately because a record holds one primary requirement.
const EXTRA_REQUIREMENTS: Partial<Record<ShareTemplateId, ShareRequirement>> = {
  trackElevation: 'elevation',
}

const MIN_TRACK_POINTS = 2
const MIN_ELEVATION_SAMPLES = 2

/** What an activity has of the things image templates require. */
export function getShareRequirements(data: ShareRenderData): Record<ShareRequirement, boolean> {
  return {
    track: data.trackPoints.length >= MIN_TRACK_POINTS,
    elevation: data.elevationSamples.length >= MIN_ELEVATION_SAMPLES,
    distance: data.stats.distanceKm > 0,
    stats: data.stats.distanceKm > 0 || data.stats.durationSec > 0,
  }
}

export function getAvailableTemplates(
  ids: readonly ShareTemplateId[],
  has: Record<ShareRequirement, boolean>,
): ShareTemplateId[] {
  return ids.filter((id) => {
    const extra = EXTRA_REQUIREMENTS[id]
    return has[SHARE_TEMPLATE_REQUIREMENTS[id]] && (!extra || has[extra])
  })
}

export interface ShareCanvasSize {
  width: number;
  height: number;
}

const PORTRAIT_SIZE: ShareCanvasSize = {
  width: SHARE_CANVAS_WIDTH,
  height: SHARE_CANVAS_HEIGHT 
}

// Templates not listed here use the default 1080×1920 portrait canvas.
const TEMPLATE_SIZES: Partial<Record<ShareTemplateId, ShareCanvasSize>> = {
  bottomBarLandscape: {
    width: LANDSCAPE_CANVAS_WIDTH,
    height: LANDSCAPE_CANVAS_HEIGHT 
  },
}

export function getTemplateSize(id: ShareTemplateId): ShareCanvasSize {
  return TEMPLATE_SIZES[id] ?? PORTRAIT_SIZE
}
