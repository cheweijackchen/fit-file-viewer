import type { ShareRenderData } from '../../shareImage/types'
import { SHARE_VIDEO_TEMPLATE_IDS, type ShareVideoTemplateId, type VideoRequirement, type VideoTemplate } from '../types'
import { flyoverTemplate } from './flyover'
import { flyoverStatsBottomTemplate, flyoverStatsSideTemplate, flyoverStatsTopTemplate } from './flyoverStats'
import { routeOnlyTemplate } from './routeOnly'
import { routeRevealTemplate } from './routeReveal'
import { routeRevealIconsTemplate } from './routeRevealIcons'

export const MIN_VIDEO_TRACK_POINTS = 2

export const VIDEO_TEMPLATES: Record<ShareVideoTemplateId, VideoTemplate> = {
  routeReveal: routeRevealTemplate,
  routeRevealIcons: routeRevealIconsTemplate,
  routeOnly: routeOnlyTemplate,
  flyover: flyoverTemplate,
  flyoverStatsTop: flyoverStatsTopTemplate,
  flyoverStatsBottom: flyoverStatsBottomTemplate,
  flyoverStatsSide: flyoverStatsSideTemplate,
}

export function getAvailableVideoTemplates(data: ShareRenderData | null | undefined): ShareVideoTemplateId[] {
  const has: Record<VideoRequirement, boolean> = {
    track: (data?.trackPoints.length ?? 0) >= MIN_VIDEO_TRACK_POINTS,
  }
  return SHARE_VIDEO_TEMPLATE_IDS.filter(id => VIDEO_TEMPLATES[id].requirements.every(req => has[req]))
}
