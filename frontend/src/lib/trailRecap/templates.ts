import { getAvailableTemplates, getShareRequirements, getTemplateSize } from '../shareImage/templates'
import { SHARE_TEMPLATE_IDS, type ShareRenderData, type ShareTemplateId, type ShareTextColorId } from '../shareImage/types'
import { hasHeartRate } from '../shareVideo/flyover/pulseReadout'
import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from '../shareVideo/templates'
import { SHARE_VIDEO_TEMPLATE_IDS, type ShareVideoTemplateId, type VideoBackgroundKind } from '../shareVideo/types'

export type TrailRecapTemplateId = ShareTemplateId | ShareVideoTemplateId

export type TemplateFilter = 'all' | 'image' | 'video'

/** What a template makes: an image, a 2D video, or a 3D (map) video. */
export type TemplateKind = 'image' | 'video' | 'video3d'

/** Why templates are left out of the wall. */
export type HiddenReason = 'elevation' | 'heartRate'

/** Order on the template wall: images and videos mixed, so both show in the first screenful. */
export const WALL_TEMPLATE_ORDER: readonly TrailRecapTemplateId[] = [
  'trackStats', 'flyoverElevation', 'routeReveal', 'trackOverlay', 'flyoverStats', 'bigNumber', 'trackElevation',
  'flyover', 'trackStatsGrid', 'flyoverHud', 'bottomBar', 'routeRevealIcons', 'trackStatsColumn', 'flyoverPulse',
  'elevation', 'flyoverBroadcast', 'trackOnly', 'routeOnly', 'statsColumn', 'bottomBarLandscape',
]

export function isVideoTemplateId(id: TrailRecapTemplateId): id is ShareVideoTemplateId {
  return (SHARE_VIDEO_TEMPLATE_IDS as readonly string[]).includes(id)
}

export function getTemplateKind(id: TrailRecapTemplateId): TemplateKind {
  if (!isVideoTemplateId(id)) {
    return 'image'
  }
  // The map templates draw their own backdrop.
  return VIDEO_TEMPLATES[id].supportsBackground ? 'video' : 'video3d'
}

export function getWallTemplateSize(id: TrailRecapTemplateId): { width: number; height: number; } {
  return isVideoTemplateId(id) ? VIDEO_TEMPLATES[id].size : getTemplateSize(id)
}

export function getWallTemplates(data: ShareRenderData) {
  const heartRate = hasHeartRate(data)
  const available = new Set<TrailRecapTemplateId>([
    ...getAvailableTemplates(SHARE_TEMPLATE_IDS, getShareRequirements(data)),
    // Without heart rate the pulse template falls back to pace; Trail Recap leaves it out instead.
    ...getAvailableVideoTemplates(data).filter(id => id !== 'flyoverPulse' || heartRate),
  ])
  const templateIds = WALL_TEMPLATE_ORDER.filter(id => available.has(id))
  const reasons: HiddenReason[] = []
  if (!getShareRequirements(data).elevation) {
    reasons.push('elevation')
  }
  if (!heartRate) {
    reasons.push('heartRate')
  }
  return {
    templateIds,
    hidden: {
      count: WALL_TEMPLATE_ORDER.length - templateIds.length,
      reasons,
    },
  }
}

export function filterTemplates(ids: readonly TrailRecapTemplateId[], filter: TemplateFilter): TrailRecapTemplateId[] {
  return ids.filter(id => filter === 'all' || (filter === 'video') === isVideoTemplateId(id))
}

/** Light videos take black text and dark ones white; only a photo lets the user choose. */
export function resolveVideoTextColor(background: VideoBackgroundKind, textColor: ShareTextColorId): ShareTextColorId {
  if (background === 'light') {
    return 'black'
  }
  return background === 'dark' ? 'white' : textColor
}

/** The chosen length of a video template, else its default for this activity. */
export function resolveDurationMs(id: ShareVideoTemplateId, data: ShareRenderData, chosen?: number): number {
  const template = VIDEO_TEMPLATES[id]
  return chosen ?? template.defaultDurationMs?.(data) ?? template.duration.defaultMs
}
