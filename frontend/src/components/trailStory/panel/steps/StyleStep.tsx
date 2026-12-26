'use client'

import { useTranslations } from 'next-intl'
import { useIsEnglishInterface } from '@/hooks/useIsEnglishInterface'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import { hasTrailTemplateLabels, resolveTrailTemplateId } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SettingsAccordion } from '../SettingsAccordion'
import { FontSettings } from '../style/FontSettings'
import { MarkerSettings } from '../style/MarkerSettings'
import { SettingsItem } from '../style/SettingsItem'
import { StatsSettings } from '../style/StatsSettings'
import { TemplatePicker } from '../style/TemplatePicker'
import { TrackSettings } from '../style/TrackSettings'

export function StyleStep() {
  const t = useTranslations('trail-story.style')
  const route = useTrailStoryStore.use.route()
  const templateId = useTrailStoryStore.use.templateId()
  const trackWidthLevel = useTrailStoryStore.use.trackWidthLevel()
  const markerStyle = useTrailStoryStore.use.markerStyle()
  const fontFamily = useTrailStoryStore.use.fontFamily()

  const isEnglish = useIsEnglishInterface()

  const shownTemplateId = route ? resolveTrailTemplateId(templateId, route.data) : templateId
  const template = VIDEO_TEMPLATES[shownTemplateId]
  const hasLabels = hasTrailTemplateLabels(shownTemplateId)
  // A template with only fixed labels has a setting here just when there is a label language to choose.
  const usesStats = template.showsText || template.maxStats !== undefined || (hasLabels && !isEnglish)

  return (
    <div className="flex flex-col gap-6">
      <TemplatePicker selected={template.id} />
      <SettingsAccordion multiple>
        <SettingsItem
          value="track"
          title={t('track')}
          summary={t(`widthLevels.${trackWidthLevel}`)}
        >
          <TrackSettings />
        </SettingsItem>
        <SettingsItem
          value="marker"
          title={t('marker')}
          summary={t(`markerStyles.${markerStyle}`)}
        >
          <MarkerSettings />
        </SettingsItem>
        <SettingsItem
          value="font"
          title={t('font')}
          summary={t(`fonts.${fontFamily}`)}
        >
          <FontSettings />
        </SettingsItem>
        <SettingsItem
          value="stats"
          title={t('stats')}
          summary={usesStats ? undefined : t('statsUnused')}
          disabled={!usesStats}
        >
          {usesStats && (
            <StatsSettings
              template={template}
              hasLabels={hasLabels}
            />
          )}
        </SettingsItem>
      </SettingsAccordion>
    </div>
  )
}
