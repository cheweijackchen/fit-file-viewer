'use client'

import { Alert, SegmentedControl, Switch } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { FlyoverBaseMap } from '@/lib/shareVideo/types'
import { TERRAIN_EXAGGERATION_RANGE } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'

const BASE_MAPS: FlyoverBaseMap[] = ['satellite', 'standard']

interface Props {
  /** Part of the chosen basemap could not be loaded. */
  loadFailed?: boolean;
  /** Names or contour lines could not be loaded. */
  overlayFailed?: boolean;
}

export function MapStep({ loadFailed = false, overlayFailed = false }: Props) {
  const t = useTranslations('trail-story.map')
  const baseMap = useTrailStoryStore.use.baseMap()
  const terrainEnabled = useTrailStoryStore.use.terrainEnabled()
  const terrainExaggeration = useTrailStoryStore.use.terrainExaggeration()
  const peakLabels = useTrailStoryStore.use.peakLabels()
  const placeNames = useTrailStoryStore.use.placeNames()
  const contourLines = useTrailStoryStore.use.contourLines()
  const { updateSettings } = useTrailStoryActions()
  // The standard map always names places.
  const namesBuiltIn = baseMap === 'standard'
  const exaggerationText = `${terrainExaggeration.toFixed(1)}×`

  return (
    <div className="flex flex-col gap-6">
      <Field label={t('baseMap')}>
        <SegmentedControl
          fullWidth
          aria-label={t('baseMap')}
          value={baseMap}
          data={BASE_MAPS.map(value => ({
            value,
            label: t(`baseMaps.${value}`),
          }))}
          onChange={value => updateSettings({ baseMap: value as FlyoverBaseMap })}
        />
        {loadFailed && (
          <Alert
            color="orange"
            icon={(
              <IconAlertTriangle
                aria-hidden
                size={18}
              />
            )}
          >
            {t('loadFailed')}
          </Alert>
        )}
      </Field>
      <Switch
        label={t('terrain')}
        checked={terrainEnabled}
        onChange={event => updateSettings({ terrainEnabled: event.currentTarget.checked })}
      />
      <Field
        label={t('exaggeration')}
        value={exaggerationText}
      >
        <LevelSlider
          thumbLabel={t('exaggeration')}
          min={TERRAIN_EXAGGERATION_RANGE.min}
          max={TERRAIN_EXAGGERATION_RANGE.max}
          step={TERRAIN_EXAGGERATION_RANGE.step}
          disabled={!terrainEnabled}
          valueText={exaggerationText}
          value={terrainExaggeration}
          onChange={value => updateSettings({ terrainExaggeration: value })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t(terrainEnabled ? 'exaggerationNote' : 'flatNote')}</div>
      </Field>
      <div className="flex flex-col gap-4">
        <Switch
          label={t('peakLabels')}
          description={t('peakLabelsNote')}
          checked={peakLabels}
          onChange={event => updateSettings({ peakLabels: event.currentTarget.checked })}
        />
        <Switch
          label={t('placeNames')}
          description={namesBuiltIn ? t('placeNamesBuiltIn') : undefined}
          disabled={namesBuiltIn}
          checked={namesBuiltIn || placeNames}
          onChange={event => updateSettings({ placeNames: event.currentTarget.checked })}
        />
        <Switch
          label={t('contourLines')}
          description={t('contourLinesNote')}
          checked={contourLines}
          onChange={event => updateSettings({ contourLines: event.currentTarget.checked })}
        />
        {overlayFailed && (
          <Alert
            color="orange"
            icon={(
              <IconAlertTriangle
                aria-hidden
                size={18}
              />
            )}
          >
            {t('overlayFailed')}
          </Alert>
        )}
      </div>
    </div>
  )
}
