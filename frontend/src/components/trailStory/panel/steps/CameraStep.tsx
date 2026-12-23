'use client'

import { Accordion, SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { FlyoverCameraDistance, FlyoverCameraMode } from '@/lib/shareVideo/types'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'
import { SettingsItem } from '../style/SettingsItem'

const MODES: FlyoverCameraMode[] = ['auto', 'overhead']
const DISTANCES: FlyoverCameraDistance[] = ['near', 'standard', 'far', 'extraFar']

export function CameraStep() {
  const t = useTranslations('trail-story.camera')
  const cameraMode = useTrailStoryStore.use.cameraMode()
  const cameraDistance = useTrailStoryStore.use.cameraDistance()
  const { updateSettings } = useTrailStoryActions()

  return (
    <div className="flex flex-col gap-6">
      <Field label={t('control')}>
        <SegmentedControl
          fullWidth
          aria-label={t('control')}
          value={cameraMode}
          data={MODES.map(value => ({
            value,
            label: t(`modes.${value}`),
          }))}
          onChange={value => updateSettings({ cameraMode: value as FlyoverCameraMode })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t(`notes.${cameraMode}`)}</div>
      </Field>
      <Accordion
        classNames={{
          control: 'px-0!',
          content: 'px-0!',
        }}
      >
        <SettingsItem
          value="distance"
          title={t('distance')}
          summary={t(`distances.${cameraDistance}`)}
        >
          <LevelSlider
            thumbLabel={t('distance')}
            min={0}
            max={DISTANCES.length - 1}
            valueText={t(`distances.${cameraDistance}`)}
            value={DISTANCES.indexOf(cameraDistance)}
            onChange={index => updateSettings({ cameraDistance: DISTANCES[index] })}
          />
        </SettingsItem>
      </Accordion>
    </div>
  )
}
