'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { FlyoverMarkerStyle } from '@/lib/shareVideo/types'
import { clampLevel } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'

const STYLES: FlyoverMarkerStyle[] = ['dot', 'arrow']

export function MarkerSettings() {
  const t = useTranslations('trail-story.style')
  const markerStyle = useTrailStoryStore.use.markerStyle()
  const markerSizeLevel = useTrailStoryStore.use.markerSizeLevel()
  const { updateSettings } = useTrailStoryActions()

  return (
    <>
      <SegmentedControl
        fullWidth
        aria-label={t('marker')}
        value={markerStyle}
        data={STYLES.map(value => ({
          value,
          label: t(`markerStyles.${value}`),
        }))}
        onChange={value => updateSettings({ markerStyle: value as FlyoverMarkerStyle })}
      />
      <Field
        label={t('size')}
        value={t(`sizeLevels.${markerSizeLevel}`)}
      >
        <LevelSlider
          thumbLabel={t('size')}
          min={1}
          max={5}
          valueText={t(`sizeLevels.${markerSizeLevel}`)}
          value={markerSizeLevel}
          onChange={value => updateSettings({ markerSizeLevel: clampLevel(value) })}
        />
      </Field>
    </>
  )
}
