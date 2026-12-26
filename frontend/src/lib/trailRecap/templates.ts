import { getAvailableTemplates, getShareRequirements, getTemplateSize } from '../shareImage/templates'
import { SHARE_TEMPLATE_IDS, type ShareRenderData, type ShareTemplateId, type ShareTextColorId } from '../shareImage/types'
import { hasHeartRate } from '../shareVideo/flyover/pulseReadout'
import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from '../shareVideo/templates'
import { SHARE_VIDEO_TEMPLATE_IDS, type ShareVideoTemplateId, type VideoBackgroundKind } from '../shareVideo/types'

export type TrailRecapTemplateId = ShareTemplateId | ShareVideoTemplateId

export type TemplateFilter = 'all' | 'image' | 'video'

/** What a template makes: an image, a 2D video, or a 3D (map) video. */
export type TemplateKind = 'image' | 'video' | 'video3d'

export interface TemplateGroup {
  kind: TemplateKind;
  ids: readonly TrailRecapTemplateId[];
}

/** Why templates are left out of the wall. */
export type HiddenReason = 'elevation' | 'heartRate'

/** The template wall, group by group. */
const WALL_GROUPS: readonly TemplateGroup[] = [
  {
    kind: 'video3d',
    ids: ['flyoverHud', 'flyoverElevation', 'flyoverStats', 'flyover', 'flyoverPulse', 'flyoverBroadcast'],
  },
  {
    kind: 'video',
    ids: ['routeReveal', 'routeRevealIcons', 'routeOnly'],
  },
  {
    kind: 'image',
    ids: [
      'trackStats', 'trackStatsGrid', 'trackStatsColumn', 'trackOverlay', 'trackElevation', 'trackOnly', 'elevation',
      'bigNumber', 'statsColumn', 'bottomBar', 'bottomBarLandscape',
    ],
  },
]

/** Order on the wall and when stepping through the templates. */
export const WALL_TEMPLATE_ORDER: readonly TrailRecapTemplateId[] = WALL_GROUPS.flatMap(({ ids }) => ids)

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

function availableTemplates(data: ShareRenderData, heartRate: boolean): Set<TrailRecapTemplateId> {
  return new Set<TrailRecapTemplateId>([
    ...getAvailableTemplates(SHARE_TEMPLATE_IDS, getShareRequirements(data)),
    // Without heart rate the pulse template falls back to pace; Trail Recap leaves it out instead.
    ...getAvailableVideoTemplates(data).filter(id => id !== 'flyoverPulse' || heartRate),
  ])
}

export function getWallTemplates(data: ShareRenderData) {
  const heartRate = hasHeartRate(data)
  const available = availableTemplates(data, heartRate)
  const templateIds = WALL_TEMPLATE_ORDER.filter(id => available.has(id))
  // The profile runs over the distance, so it can be missing although the altitude is there.
  const noElevation = !getShareRequirements(data).elevation
    && (data.stats.distanceKm > 0 || data.stats.maxElevationM === null)
  // What elevation and heart rate would not bring back is missing for another reason.
  const restored = availableTemplates(noElevation
    ? {
      ...data,
      elevationSamples: [0, 1].map(distanceKm => ({
        distanceKm,
        elevationM: 0,
      })),
    }
    : data, true)
  const reasons: HiddenReason[] = []
  if (restored.size === WALL_TEMPLATE_ORDER.length) {
    if (noElevation) {
      reasons.push('elevation')
    }
    if (!heartRate) {
      reasons.push('heartRate')
    }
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

/** The groups of the wall that have any of `ids`, in the order of the wall. */
export function groupTemplates(ids: readonly TrailRecapTemplateId[]): TemplateGroup[] {
  return WALL_GROUPS
    .map(({ kind, ids: groupIds }) => ({
      kind,
      ids: groupIds.filter(id => ids.includes(id)),
    }))
    .filter(group => group.ids.length > 0)
}

/** The templates to step through in the preview: the filtered wall, or all of it when the shown one is filtered out. */
export function getStepTemplates(ids: readonly TrailRecapTemplateId[], filter: TemplateFilter, shown: TrailRecapTemplateId): TrailRecapTemplateId[] {
  const filtered = filterTemplates(ids, filter)
  return filtered.includes(shown) ? filtered : [...ids]
}

/** The templates before and after `shown`; undefined at either end. */
export function getNeighbours(ids: readonly TrailRecapTemplateId[], shown: TrailRecapTemplateId) {
  const index = ids.indexOf(shown)
  return {
    index,
    previous: ids[index - 1] as TrailRecapTemplateId | undefined,
    next: index < 0 ? undefined : ids[index + 1] as TrailRecapTemplateId | undefined,
  }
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
