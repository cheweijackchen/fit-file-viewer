'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { hasTravelTimes } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SettingsItem } from '../style/SettingsItem'

const PACINGS: FlyoverTravelPacing[] = ['distance', 'time']

/** How the point advances during the travel. Without times in the route, 'time' can not be picked. */
export function PacingSettings() {
  const t = useTranslations('trail-story.time')
  const route = useTrailStoryStore.use.route()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const { updateSettings } = useTrailStoryActions()
  const timeUnavailable = useMemo(() => route !== null && !hasTravelTimes(route.data), [route])
  // The pick is kept for the next route; what is shown is what plays.
  const effective: FlyoverTravelPacing = timeUnavailable ? 'distance' : travelPacing

  return (
    <SettingsItem
      value="pacing"
      title={t('pacing')}
      summary={t(`pacings.${effective}`)}
    >
      <div className="flex flex-col gap-2">
        <SegmentedControl
          fullWidth
          aria-label={t('pacing')}
          value={effective}
          data={PACINGS.map(value => ({
            value,
            label: t(`pacings.${value}`),
            disabled: value === 'time' && timeUnavailable,
          }))}
          onChange={value => updateSettings({ travelPacing: value as FlyoverTravelPacing })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">
          {timeUnavailable ? t('pacingUnavailable') : t(`pacingNotes.${effective}`)}
        </div>
      </div>
    </SettingsItem>
  )
}
