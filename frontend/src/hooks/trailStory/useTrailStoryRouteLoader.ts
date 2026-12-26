'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useRef, useState } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import { createDemoTrailRoute } from '@/lib/trailStory/demoRoute'
import { loadTrailRoute } from '@/lib/trailStory/loadRoute'
import { MAX_GPX_POINTS } from '@/lib/trailStory/parseGpx'
import { TrailRouteError, type TrailRouteErrorCode } from '@/lib/trailStory/routeError'
import { useTrailStoryActions } from '@/store/trailStory/useTrailStoryStore'

export function useTrailStoryRouteLoader() {
  const t = useTranslations('trail-story.route')
  const { setRoute } = useTrailStoryActions()
  const [loading, setLoading] = useState(false)
  const [errorCode, setErrorCode] = useState<TrailRouteErrorCode | null>(null)
  // Only the latest pick may land: an earlier, slower file must not overwrite it.
  const requestRef = useRef(0)

  const loadFile = useCallback(async (file: File) => {
    const request = ++requestRef.current
    setLoading(true)
    setErrorCode(null)
    try {
      const route = await loadTrailRoute(file)
      if (request === requestRef.current) {
        setRoute(route)
      }
    } catch (error) {
      console.warn(error)
      if (request === requestRef.current) {
        setErrorCode(error instanceof TrailRouteError ? error.code : 'parse-failed')
      }
    } finally {
      if (request === requestRef.current) {
        setLoading(false)
      }
    }
  }, [setRoute])

  const loadDemo = useCallback(() => {
    requestRef.current++
    setLoading(false)
    setErrorCode(null)
    setRoute(createDemoTrailRoute(t('demoName')))
  }, [setRoute, t])

  return {
    loading,
    errorMessage: errorCode ? t(`errors.${errorCode}`, {
      maxSize: MAX_FILE_SIZE_IN_MB,
      maxPoints: MAX_GPX_POINTS,
    }) : null,
    loadFile,
    loadDemo,
  }
}

export type TrailStoryRouteLoader = ReturnType<typeof useTrailStoryRouteLoader>
