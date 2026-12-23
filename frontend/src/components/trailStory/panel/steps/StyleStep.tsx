'use client'

import { Accordion } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import { resolveTrailTemplateId } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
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

  const template = VIDEO_TEMPLATES[route ? resolveTrailTemplateId(templateId, route.data) : templateId]
  const usesStats = template.showsText || template.maxStats !== undefined

  return (
    <div className="flex flex-col gap-6">
      <TemplatePicker selected={template.id} />
      <Accordion
        multiple
        classNames={{
          control: 'px-0!',
          content: 'px-0!',
        }}
      >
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
          {usesStats && <StatsSettings template={template} />}
        </SettingsItem>
      </Accordion>
    </div>
  )
}
