'use client'

import { useMediaQuery } from '@mantine/hooks'
import clsx from 'clsx'
import { useEffect, useMemo, useRef } from 'react'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { getWallTemplates } from '@/lib/trailRecap/templates'
import { useTrailRecapActions, useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { PreviewColumn } from './PreviewColumn'
import { PreviewStage } from './PreviewStage'
import { TemplateWall } from './wall/TemplateWall'

/** `lg` and up: wall and preview side by side. */
const SIDE_BY_SIDE_QUERY = '(min-width: 64em)'

interface Props {
  route: TrailRoute;
}

/** Everything after upload: the template wall, with the preview beside it (desktop) or over it (phones). */
export function RouteWorkspace({ route }: Props) {
  const stage = useTrailRecapStore.use.stage()
  const templateId = useTrailRecapStore.use.templateId()
  const { selectTemplate, openPreview, closePreview } = useTrailRecapActions()
  const sideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY, false, { getInitialValueInEffect: false })
  const wall = useMemo(() => getWallTemplates(route.data), [route.data])
  const selectedId = templateId && wall.templateIds.includes(templateId) ? templateId : wall.templateIds[0]
  const previewing = !sideBySide && stage === 'preview'
  const wallRef = useRef<HTMLDivElement>(null)
  const wasPreviewing = useRef(false)

  // Back from the phone preview: focus returns to the card it was opened from.
  useEffect(() => {
    if (wasPreviewing.current && !previewing) {
      wallRef.current?.querySelector<HTMLElement>(`[data-template-id="${selectedId}"]`)?.focus({ preventScroll: true })
    }
    wasPreviewing.current = previewing
  }, [previewing, selectedId])

  return (
    <main className={clsx('relative min-h-0 flex-1', sideBySide && 'grid grid-cols-[minmax(0,1fr)_22.5rem] grid-rows-[minmax(0,1fr)]')}>
      {/* Hidden, not unmounted or display:none, so the scroll position and the thumbnails survive the preview. */}
      <div
        ref={wallRef}
        inert={previewing}
        className={clsx('size-full min-h-0', previewing && 'invisible')}
      >
        <TemplateWall
          route={route}
          wall={wall}
          selectedId={sideBySide ? selectedId : null}
          onPick={sideBySide ? selectTemplate : openPreview}
        />
      </div>
      {sideBySide && <PreviewColumn templateId={selectedId} />}
      {previewing && (
        <PreviewStage
          templateId={selectedId}
          onBack={closePreview}
        />
      )}
    </main>
  )
}
