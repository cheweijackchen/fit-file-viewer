'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import { Taiwan100MountainPeak } from '@/constants/peaks'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { readMapNames, subscribeMapNames } from '@/lib/shareVideo/flyover/loadedMapNames'
import { englishPeakName } from '@/lib/shareVideo/flyover/mapLabelData'
import type { CameraSuggestion } from '@/lib/trailStory/cameraSuggestions'

/**
 * What to call a suggestion. English summit names are those of the map's peak labels, when the map has loaded them;
 * otherwise the Chinese name stays.
 */
export function useSuggestionNames(data: ShareRenderData) {
  const t = useTranslations('trail-story.cameraViews')
  const chinese = useLocale().startsWith('zh')
  const features = useSyncExternalStore(subscribeMapNames, () => readMapNames(data.trackPoints), () => null)

  return (suggestion: CameraSuggestion): string => {
    if (suggestion.kind === 'highest') {
      return t('highest')
    }
    const english = !chinese && features ? englishPeakName(suggestion.peakId, features) : null
    return english ?? Taiwan100MountainPeak[suggestion.peakId].name
  }
}
