'use client'

import { Alert, SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import {
  extractElevationSamples,
  extractShareStats,
  extractTrackPoints,
} from '@/lib/shareImage/extract'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { useFitDataStore } from '@/store/app/useFitDataStore'
import { useShareSettings } from '../useShareSettings'
import { ImageSharePanel } from './ImageSharePanel'
import { VideoSharePanel } from './video/VideoSharePanel'

type ShareMode = 'image' | 'video'

interface Props {
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Shell: builds the render data, owns the settings shared by both modes and switches the panel. */
export function ActivityShareBody({ onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const fitData = useFitDataStore.use.fitData()
  const fileName = useFitDataStore.use.fileName()
  const [mode, setMode] = useState<ShareMode>('image')

  const defaultActivityName = t('defaultActivityName')
  const data = useMemo<ShareRenderData | null>(() => {
    if (!fitData) {
      return null
    }
    return {
      stats: extractShareStats(fitData, fileName, defaultActivityName),
      trackPoints: extractTrackPoints(fitData),
      elevationSamples: extractElevationSamples(fitData),
    }
  }, [fitData, fileName, defaultActivityName])

  const settings = useShareSettings(data?.stats.activityName ?? '')

  const labels = useMemo<ShareLabels>(() => ({
    distance: t('labels.distance'),
    ascent: t('labels.ascent'),
    time: t('labels.time'),
    avgPace: t('labels.avgPace'),
    avgSpeed: t('labels.avgSpeed'),
    avgHeartRate: t('labels.avgHeartRate'),
    maxElevation: t('labels.maxElevation'),
  }), [t])

  if (!data) {
    return (
      <div className="p-4">
        <Alert color="yellow">{t('noData')}</Alert>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-4 pt-4">
        <SegmentedControl
          fullWidth
          aria-label={t('mode.label')}
          value={mode}
          data={[
            {
              value: 'image',
              label: t('mode.image') 
            },
            {
              value: 'video',
              label: t('mode.video') 
            },
          ]}
          onChange={value => setMode(value as ShareMode)}
        />
      </div>
      {mode === 'image'
        ? (
          <ImageSharePanel
            data={data}
            labels={labels}
            settings={settings}
            onColorPickerOpenChange={onColorPickerOpenChange}
          />
        )
        : (
          <VideoSharePanel
            data={data}
            labels={labels}
            settings={settings}
            onColorPickerOpenChange={onColorPickerOpenChange}
          />
        )}
    </div>
  )
}
