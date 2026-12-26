import type { ShareTemplateId } from '../shareImage/types'
import type { ShareVideoTemplateId } from '../shareVideo/types'

// Complete records, so a new template does not compile until it is listed; the test draws each to check its entry.
const IMAGE_TEMPLATES: Record<ShareTemplateId, boolean> = {
  trackOnly: false,
  trackStatsColumn: true,
  trackStats: true,
  trackStatsGrid: true,
  trackOverlay: true,
  statsColumn: true,
  bigNumber: true,
  bottomBar: false,
  bottomBarLandscape: false,
  elevation: true,
  trackElevation: true,
}

const VIDEO_TEMPLATES: Record<ShareVideoTemplateId, boolean> = {
  routeReveal: true,
  routeRevealIcons: true,
  routeOnly: false,
  flyover: false,
  flyoverStats: true,
  flyoverElevation: false,
  flyoverHud: true,
  flyoverPulse: true,
  flyoverBroadcast: true,
}

const DRAWS_LABELS = {
  ...IMAGE_TEMPLATES,
  ...VIDEO_TEMPLATES,
}

/** The template draws the names of its stats, so their language can be chosen (others draw only values and units). */
export function drawsStatLabels(templateId: ShareTemplateId | ShareVideoTemplateId): boolean {
  return DRAWS_LABELS[templateId]
}
