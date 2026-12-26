'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import type { ShareLabels } from '@/lib/shareImage/types'
import { resolveDrawnLabels, TRAIL_STORY_ENGLISH_LABELS } from '@/lib/shareLabels/shareLabels'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

/** The words drawn inside the video: English, or the interface language when the user asked for it. */
export function useTrailStoryLabels(): ShareLabels {
  const t = useTranslations('trail-story.labels')
  const useInterfaceLanguage = useTrailStoryStore.use.labelsInInterfaceLanguage()
  return useMemo(() => resolveDrawnLabels<ShareLabels>({
    useInterfaceLanguage,
    interfaceLabels: {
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
    },
    englishLabels: TRAIL_STORY_ENGLISH_LABELS,
  }), [t, useInterfaceLanguage])
}
