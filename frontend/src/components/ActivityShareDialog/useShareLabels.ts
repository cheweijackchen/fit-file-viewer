'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import type { ShareLabels } from '@/lib/shareImage/types'
import { FIT_SHARE_ENGLISH_LABELS, resolveDrawnLabels } from '@/lib/shareLabels/shareLabels'

/** The stat labels in the interface language, for the controls. */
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

/** The stat labels drawn on share images and videos: English, or the interface language when the user asked for it. */
export function useDrawnShareLabels(useInterfaceLanguage: boolean): ShareLabels {
  const interfaceLabels = useShareLabels()
  return useMemo(() => resolveDrawnLabels({
    useInterfaceLanguage,
    interfaceLabels,
    englishLabels: FIT_SHARE_ENGLISH_LABELS,
  }), [useInterfaceLanguage, interfaceLabels])
}
