'use client'

import clsx from 'clsx'
import { AppHeader } from '@/app/components/AppHeader'
import { useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { RouteWorkspace } from './RouteWorkspace'
import { UploadStage } from './UploadStage'

export function TrailRecapApp() {
  const route = useTrailRecapStore.use.route()
  const stage = useTrailRecapStore.use.stage()
  const uploading = stage === 'upload' || !route

  return (
    // After upload the page is one screen tall and the wall scrolls inside it.
    <div className={clsx('flex flex-col', uploading ? 'min-h-dvh' : 'h-dvh overflow-hidden')}>
      <AppHeader />
      {uploading
        ? <UploadStage />
        : <RouteWorkspace route={route} />}
    </div>
  )
}
