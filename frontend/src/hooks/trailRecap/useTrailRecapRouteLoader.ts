'use client'

import { useTrailRouteLoader } from '@/hooks/useTrailRouteLoader'
import { useTrailRecapActions } from '@/store/trailRecap/useTrailRecapStore'

export function useTrailRecapRouteLoader() {
  const { setRoute } = useTrailRecapActions()
  return useTrailRouteLoader({
    namespace: 'trail-recap.upload',
    onRoute: setRoute,
  })
}
