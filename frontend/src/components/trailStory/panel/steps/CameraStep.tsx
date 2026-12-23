'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { FLYOVER_FOLLOW_PITCH_RANGE, FLYOVER_PITCH } from '@/lib/shareVideo/flyover/constants'
import type { FlyoverCameraDistance, FlyoverCameraMode } from '@/lib/shareVideo/types'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'
import { SettingsAccordion } from '../SettingsAccordion'
import { SettingsItem } from '../style/SettingsItem'

const MODES: FlyoverCameraMode[] = ['auto', 'overhead']
const DISTANCES: FlyoverCameraDistance[] = ['near', 'standard', 'far', 'extraFar']

export function CameraStep() {
  const t = useTranslations('trail-story.camera')
  const cameraMode = useTrailStoryStore.use.cameraMode()
  const cameraDistance = useTrailStoryStore.use.cameraDistance()
  const cameraPitchDeg = useTrailStoryStore.use.cameraPitchDeg()
  const { updateSettings } = useTrailStoryActions()
  const overhead = cameraMode === 'overhead'
  // Overhead looks straight down whatever was picked; the pick comes back with 'auto'.
  const pitchText = `${overhead ? FLYOVER_PITCH.flat : cameraPitchDeg}°`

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
      <SettingsAccordion>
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
        <SettingsItem
          value="pitch"
          title={t('pitch')}
          summary={pitchText}
        >
          <LevelSlider
            thumbLabel={t('pitch')}
            min={FLYOVER_FOLLOW_PITCH_RANGE.min}
            max={FLYOVER_FOLLOW_PITCH_RANGE.max}
            disabled={overhead}
            valueText={pitchText}
            value={cameraPitchDeg}
            onChange={value => updateSettings({ cameraPitchDeg: value })}
          />
          <div className="text-xs leading-relaxed text-(--ts-muted)">{t(overhead ? 'pitchFixed' : 'pitchNote')}</div>
        </SettingsItem>
      </SettingsAccordion>
    </div>
  )
}
