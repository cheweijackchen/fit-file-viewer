import type { ShareTemplateId } from './types'

export type ShareRequirement = 'track' | 'elevation' | 'stats' | 'distance'

export const SHARE_TEMPLATE_REQUIREMENTS: Record<ShareTemplateId, ShareRequirement> = {
  trackStats: 'track',
  trackStatsColumn: 'track',
  trackStatsGrid: 'track',
  trackOverlay: 'track',
  statsColumn: 'stats',
  bigNumber: 'distance',
  bottomBar: 'stats',
  elevation: 'elevation',
  trackElevation: 'track',
  trackOnly: 'track',
}

// trackElevation needs both; listed separately because a record holds one primary requirement.
const EXTRA_REQUIREMENTS: Partial<Record<ShareTemplateId, ShareRequirement>> = {
  trackElevation: 'elevation',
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
