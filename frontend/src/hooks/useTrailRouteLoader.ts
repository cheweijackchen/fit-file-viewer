'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useRef, useState } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { loadFormosaDemoRoute } from '@/lib/routeFile/formosaDemoRoute'
import { loadTrailRoute } from '@/lib/routeFile/loadRoute'
import { MAX_GPX_POINTS } from '@/lib/routeFile/parseGpx'
import { TrailRouteError, type TrailRouteErrorCode } from '@/lib/routeFile/routeError'

interface Params {
  /** Where `demoName` and `errors.*` are translated. */
  namespace: 'trail-story.route' | 'trail-recap.upload';
  onRoute: (route: TrailRoute) => void;
}

/** Reads an uploaded (or the demo) route and hands it to `onRoute`. */
export function useTrailRouteLoader({ namespace, onRoute }: Params) {
  const t = useTranslations(namespace)
  const [loading, setLoading] = useState(false)
  const [errorCode, setErrorCode] = useState<TrailRouteErrorCode | null>(null)
  // Only the latest pick may land: an earlier, slower file must not overwrite it.
  const requestRef = useRef(0)

  const load = useCallback(async (read: () => Promise<TrailRoute>) => {
    const request = ++requestRef.current
    setLoading(true)
    setErrorCode(null)
    try {
      const route = await read()
      if (request === requestRef.current) {
        onRoute(route)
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
  }, [onRoute])

  const loadFile = useCallback((file: File) => load(() => loadTrailRoute(file)), [load])

  const loadDemo = useCallback(() => load(() => loadFormosaDemoRoute(t('demoName'))), [load, t])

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
