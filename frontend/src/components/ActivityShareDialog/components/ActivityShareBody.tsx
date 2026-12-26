'use client'

import { Alert } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import { DEFAULT_SHEET_SNAP, type SheetSnap } from '@/lib/bottomSheet'
import { resolveHeartRateSettings } from '@/lib/resolveHeartRateSettings'
import {
  extractElevationSamples,
  extractShareStats,
  extractTrackPoints,
  extractTrackTimeline,
} from '@/lib/shareImage/extract'
import type { ShareLabels, ShareRenderData } from '@/lib/shareImage/types'
import { useFitDataStore } from '@/store/app/useFitDataStore'
import { useBackgroundImage } from '../useBackgroundImage'
import { useShareSettings } from '../useShareSettings'
import { ShareSheetSnapContext } from '../useShareSheetSnap'
import { ImageSharePanel } from './ImageSharePanel'
import { ShareModeToggle, type ShareMode } from './ShareModeToggle'
import { VideoSharePanel } from './video/VideoSharePanel'

interface Props {
  onColorPickerOpenChange?: (opened: boolean) => void;
}

/** Shell: builds the render data, owns the settings shared by both modes and switches the panel. */
export function ActivityShareBody({ onColorPickerOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const fitData = useFitDataStore.use.fitData()
  const fileName = useFitDataStore.use.fileName()
  const [mode, setMode] = useState<ShareMode>('image')
  // Held here so both modes use the same photo; released when the dialog body unmounts.
  const backgroundImage = useBackgroundImage()
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>(DEFAULT_SHEET_SNAP)
  const sheetSnapValue = useMemo(() => ({
    snap: sheetSnap,
    setSnap: setSheetSnap 
  }), [sheetSnap])

  const defaultActivityName = t('defaultActivityName')
  const data = useMemo<ShareRenderData | null>(() => {
    if (!fitData) {
      return null
    }
    const { restingHeartRate, maxHeartRate } = resolveHeartRateSettings(fitData)
    return {
      heartRateSettings: {
        restingHeartRate,
        maxHeartRate 
      },
      stats: extractShareStats(fitData, fileName, defaultActivityName),
      trackPoints: extractTrackPoints(fitData),
      timeline: extractTrackTimeline(fitData),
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
    pace: t('labels.pace'),
    speed: t('labels.speed'),
    heartRate: t('labels.heartRate'),
  }), [t])

  if (!data) {
    return (
      <div className="px-4 pb-4 max-md:pt-14">
        <Alert color="yellow">{t('noData')}</Alert>
      </div>
    )
  }

  const modeToggle = (
    <ShareModeToggle
      mode={mode}
      onChange={setMode}
    />
  )

  return (
    <ShareSheetSnapContext value={sheetSnapValue}>
      <div className="flex min-h-0 flex-1 flex-col">
        {mode === 'image'
          ? (
            <ImageSharePanel
              data={data}
              labels={labels}
              settings={settings}
              backgroundImage={backgroundImage}
              modeToggle={modeToggle}
              onColorPickerOpenChange={onColorPickerOpenChange}
            />
          )
          : (
            <VideoSharePanel
              data={data}
              labels={labels}
              settings={settings}
              backgroundImage={backgroundImage}
              modeToggle={modeToggle}
              onColorPickerOpenChange={onColorPickerOpenChange}
            />
          )}
      </div>
    </ShareSheetSnapContext>
  )
}
