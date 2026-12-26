'use client'

import { useTrailRouteLoader } from '@/hooks/useTrailRouteLoader'
import { useTrailStoryActions } from '@/store/trailStory/useTrailStoryStore'

export function useTrailStoryRouteLoader() {
  const { setRoute } = useTrailStoryActions()
  return useTrailRouteLoader({
    namespace: 'trail-story.route',
    onRoute: setRoute,
  })
}

export type TrailStoryRouteLoader = ReturnType<typeof useTrailStoryRouteLoader>
