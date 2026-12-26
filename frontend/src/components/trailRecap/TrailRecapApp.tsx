'use client'

import { useMediaQuery } from '@mantine/hooks'
import clsx from 'clsx'
import { useRef } from 'react'
import { AppHeader } from '@/app/components/AppHeader'
import { LeaveConfirmModal } from '@/components/trailStory/LeaveConfirmModal'
import { LocaleSwitchGuardProvider } from '@/hooks/localeSwitchGuard'
import { useMakingGuard } from '@/hooks/trailRecap/useMakingGuard'
import { useStepHistory } from '@/hooks/trailRecap/useStepHistory'
import { useTrailRecapActions, useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { RouteWorkspace } from './RouteWorkspace'
import { UploadStage } from './UploadStage'

/** `lg` and up: wall and preview side by side. */
const SIDE_BY_SIDE_QUERY = '(min-width: 64em)'

export function TrailRecapApp() {
  const route = useTrailRecapStore.use.route()
  const stage = useTrailRecapStore.use.stage()
  const making = useTrailRecapStore.use.making()
  const { closePreview } = useTrailRecapActions()
  const sideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY, false, { getInitialValueInEffect: false })
  const uploading = stage === 'upload' || !route
  const previewing = !uploading && !sideBySide && stage === 'preview'
  const guard = useMakingGuard(making)
  const editorBackRef = useRef<() => boolean>(null)
  const { exit, suspend } = useStepHistory({
    held: previewing || making,
    onBack() {
      if (making) {
        guard.ask(previewing ? closePreview : exit)
        return true
      }
      // One layer at a time; only the last one gives up the history entry.
      if (editorBackRef.current?.()) {
        return true
      }
      closePreview()
      return false
    },
  })

  return (
    <LocaleSwitchGuardProvider value={guard.guardLocaleSwitch}>
      {/* After upload the page is one screen tall and the wall scrolls inside it. */}
      <div className={clsx('flex flex-col', uploading ? 'min-h-dvh' : 'h-dvh overflow-hidden')}>
        <div
          className="contents"
          onClickCapture={guard.handleClickCapture}
        >
          <AppHeader />
        </div>
        {uploading
          ? <UploadStage />
          : (
            <RouteWorkspace
              route={route}
              sideBySide={sideBySide}
              editorBackRef={editorBackRef}
            />
          )}
      </div>
      <LeaveConfirmModal
        opened={guard.confirming}
        onStay={guard.stay}
        onLeave={() => guard.leave(suspend)}
      />
    </LocaleSwitchGuardProvider>
  )
}
