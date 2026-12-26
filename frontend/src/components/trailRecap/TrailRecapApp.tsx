'use client'

import { AppHeader } from '@/app/components/AppHeader'
import { useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { LoadedRoute } from './LoadedRoute'
import { UploadStage } from './UploadStage'

export function TrailRecapApp() {
  const route = useTrailRecapStore.use.route()
  const stage = useTrailRecapStore.use.stage()

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      {stage === 'upload' || !route
        ? <UploadStage />
        : <LoadedRoute route={route} />}
    </div>
  )
}
