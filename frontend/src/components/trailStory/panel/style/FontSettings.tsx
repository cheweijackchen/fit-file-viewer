'use client'

import { NativeSelect } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { TrailStoryFontFamily } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

const FAMILIES: TrailStoryFontFamily[] = ['default', 'serif', 'mono']

export function FontSettings() {
  const t = useTranslations('trail-story.style')
  const fontFamily = useTrailStoryStore.use.fontFamily()
  const { updateSettings } = useTrailStoryActions()

  return (
    <NativeSelect
      label={t('fontLabel')}
      value={fontFamily}
      data={FAMILIES.map(value => ({
        value,
        label: t(`fonts.${value}`),
      }))}
      onChange={event => updateSettings({ fontFamily: event.currentTarget.value as TrailStoryFontFamily })}
    />
  )
}
