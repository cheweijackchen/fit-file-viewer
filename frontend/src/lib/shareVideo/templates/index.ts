import type { ShareRenderData } from '../../shareImage/types'
import { SHARE_VIDEO_TEMPLATE_IDS, type ShareVideoTemplateId, type VideoRequirement, type VideoTemplate } from '../types'
import { flyoverTemplate } from './flyover'
import { flyoverBroadcastTemplate } from './flyoverBroadcast'
import { flyoverElevationTemplate } from './flyoverElevation'
import { flyoverHudTemplate } from './flyoverHud'
import { flyoverPulseTemplate } from './flyoverPulse'
import { flyoverStatsTemplate } from './flyoverStats'
import { routeOnlyTemplate } from './routeOnly'
import { routeRevealTemplate } from './routeReveal'
import { routeRevealIconsTemplate } from './routeRevealIcons'

export const MIN_VIDEO_TRACK_POINTS = 2
export const MIN_VIDEO_ELEVATION_SAMPLES = 2

export const VIDEO_TEMPLATES: Record<ShareVideoTemplateId, VideoTemplate> = {
  routeReveal: routeRevealTemplate,
  routeRevealIcons: routeRevealIconsTemplate,
  routeOnly: routeOnlyTemplate,
  flyover: flyoverTemplate,
  flyoverStats: flyoverStatsTemplate,
  flyoverElevation: flyoverElevationTemplate,
  flyoverHud: flyoverHudTemplate,
  flyoverPulse: flyoverPulseTemplate,
  flyoverBroadcast: flyoverBroadcastTemplate,
}

export function getAvailableVideoTemplates(data: ShareRenderData | null | undefined): ShareVideoTemplateId[] {
  const has: Record<VideoRequirement, boolean> = {
    track: (data?.trackPoints.length ?? 0) >= MIN_VIDEO_TRACK_POINTS,
    elevation: (data?.elevationSamples.length ?? 0) >= MIN_VIDEO_ELEVATION_SAMPLES,
  }
  return SHARE_VIDEO_TEMPLATE_IDS.filter(id => VIDEO_TEMPLATES[id].requirements.every(req => has[req]))
}
