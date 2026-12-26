'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import type { ShareLabels } from '@/lib/shareImage/types'

/** The stat labels drawn on share images and videos, in the page's language. */
export function useShareLabels(): ShareLabels {
  const t = useTranslations('fit-file-viewer.share')
  return useMemo<ShareLabels>(() => ({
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
}
