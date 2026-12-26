import { resolveDurationMs } from './templates'
import type { ShareColor, ShareRenderData } from '../shareImage/types'
import { resolveStatsPlacementChoice, type StatsPlacementChoice } from '../shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '../shareVideo/templates'
import type { FlyoverCameraDistance, ShareStatKey, ShareVideoTemplateId } from '../shareVideo/types'
import { DEFAULT_TRAIL_STORY_SETTINGS, TRAIL_STORY_TEMPLATE_IDS, type TrailStorySettings, type TrailStoryTemplateId } from '../trailStory/settings'

/** The settings of Trail Recap that Trail Story has too. */
interface CarriedSettings {
  color: ShareColor;
  showTitle: boolean;
  titleText: string;
  statKeys: ShareStatKey[];
  labelsInInterfaceLanguage: boolean;
  durations: Partial<Record<ShareVideoTemplateId, number>>;
  cameraDistance: FlyoverCameraDistance;
  statsPlacements: Partial<Record<ShareVideoTemplateId, StatsPlacementChoice>>;
}

export function isTrailStoryTemplateId(id: string): id is TrailStoryTemplateId {
  return (TRAIL_STORY_TEMPLATE_IDS as readonly string[]).includes(id)
}

/**
 * The Trail Story settings that make the same video as the one shown in Trail Recap. Apply after `setRoute`, which
 * overwrites the title and length. Settings only Trail Story has are left out, so they keep their values.
 */
export function toTrailStorySettings(
  templateId: TrailStoryTemplateId,
  data: ShareRenderData,
  settings: CarriedSettings,
): Partial<TrailStorySettings> {
  const { statsLayouts } = VIDEO_TEMPLATES[templateId]
  // Trail Recap keeps a placement per template, Trail Story one for all of them.
  const placement = statsLayouts
    ? resolveStatsPlacementChoice(statsLayouts, settings.statsPlacements[templateId])
    : {
      arrangement: DEFAULT_TRAIL_STORY_SETTINGS.statsArrangement,
      position: DEFAULT_TRAIL_STORY_SETTINGS.statsPosition,
    }
  return {
    templateId,
    trackColor: settings.color,
    showTitle: settings.showTitle,
    title: settings.titleText,
    durationMs: resolveDurationMs(templateId, data, settings.durations[templateId]),
    cameraDistance: settings.cameraDistance,
    // Not limited to this template's count: Trail Story does that itself, and keeps the rest for other templates.
    statKeys: settings.statKeys,
    statsArrangement: placement.arrangement,
    statsPosition: placement.position,
    labelsInInterfaceLanguage: settings.labelsInInterfaceLanguage,
  }
}
