'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import type { ShareLabels } from '@/lib/shareImage/types'

/** The words drawn inside the video, in the current language. */
export function useTrailStoryLabels(): ShareLabels {
  const t = useTranslations('trail-story.labels')
  return useMemo(() => ({
    distance: t('distance'),
    ascent: t('ascent'),
    time: t('time'),
    avgPace: t('avgPace'),
    avgSpeed: t('avgSpeed'),
    avgHeartRate: t('avgHeartRate'),
    maxElevation: t('maxElevation'),
    pace: t('pace'),
    speed: t('speed'),
    heartRate: t('heartRate'),
  }), [t])
}
