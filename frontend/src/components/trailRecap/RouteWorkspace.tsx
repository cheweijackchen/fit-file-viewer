'use client'

import { useDebouncedValue } from '@mantine/hooks'
import clsx from 'clsx'
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { ShareLockedRegion } from '@/components/ActivityShareDialog/components/ShareLockedRegion'
import { useBackgroundImage } from '@/components/ActivityShareDialog/useBackgroundImage'
import { useSettledPhoto } from '@/components/ActivityShareDialog/useSettledPhoto'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { withAvailableBackgrounds } from '@/lib/trailRecap/look'
import { getStepTemplates, getWallTemplates } from '@/lib/trailRecap/templates'
import { useTrailRecapActions, useTrailRecapStore } from '@/store/trailRecap/useTrailRecapStore'
import { TemplateEditor } from './editor/TemplateEditor'
import { TemplateWall } from './wall/TemplateWall'
import { WorkspaceColumns } from './WorkspaceColumns'

/** The wall is redrawn once an adjustment has paused this long, never during a drag. */
const WALL_SETTLE_MS = 350
/** A little longer than the column takes to change its width. */
const COLUMN_SETTLE_MS = 500

interface Props {
  route: TrailRoute;
  /** Wall and preview beside each other (desktop); else the preview covers the wall. */
  sideBySide: boolean;
  /** The editor's own step back, for the browser's Back. */
  editorBackRef: RefObject<(() => boolean) | null>;
}

/** Everything after upload: the template wall and the editor of one template. Mounted once per route. */
export function RouteWorkspace({ route, sideBySide, editorBackRef }: Props) {
  const stage = useTrailRecapStore.use.stage()
  const filter = useTrailRecapStore.use.filter()
  const templateId = useTrailRecapStore.use.templateId()
  const storedSettings = useTrailRecapStore.use.settings()
  const making = useTrailRecapStore.use.making()
  const { selectTemplate, openPreview, closePreview } = useTrailRecapActions()
  const [adjusting, setAdjusting] = useState(false)

  // One photo for all the templates; released with this component.
  const backgroundImage = useBackgroundImage()
  const { photo } = backgroundImage
  const settings = useMemo(() => withAvailableBackgrounds(storedSettings, !!photo), [storedSettings, photo])
  const [settledSettings] = useDebouncedValue(settings, WALL_SETTLE_MS)
  const settledPhoto = useSettledPhoto(photo, WALL_SETTLE_MS)

  const wall = useMemo(() => getWallTemplates(route.data), [route.data])
  const selectedId = templateId && wall.templateIds.includes(templateId) ? templateId : wall.templateIds[0]
  const previewing = !sideBySide && stage === 'preview'
  const wallRef = useRef<HTMLDivElement>(null)
  const wasPreviewing = useRef(false)

  // The settings are closed when the preview is opened again.
  if (!sideBySide && !previewing && adjusting) {
    setAdjusting(false)
  }

  // Back from the phone preview: focus returns to the card of the template that was shown.
  useEffect(() => {
    if (wasPreviewing.current && !previewing) {
      const card = wallRef.current?.querySelector<HTMLElement>(`[data-template-id="${selectedId}"]`)
      card?.focus({ preventScroll: true })
      card?.scrollIntoView({ block: 'nearest' })
    }
    wasPreviewing.current = previewing
  }, [previewing, selectedId])

  // The column changes its width with the settings and the wall wraps again: keep the selected card in view meanwhile.
  useEffect(() => {
    const element = wallRef.current
    if (!sideBySide || !element) {
      return
    }
    const observer = new ResizeObserver(() => {
      element.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
    })
    // Observing reports once right away, before anything moved.
    observer.observe(element)
    const timer = setTimeout(() => observer.disconnect(), COLUMN_SETTLE_MS)
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [adjusting, sideBySide])

  return (
    <WorkspaceColumns
      sideBySide={sideBySide}
      mode={adjusting ? 'adjust' : 'preview'}
      // Hidden, not unmounted or display:none, so the scroll position and the thumbnails survive the preview.
      wall={(
        <div
          ref={wallRef}
          inert={previewing}
          className={clsx('size-full min-h-0', sideBySide && 'col-start-1 row-start-1', previewing && 'invisible')}
        >
          <ShareLockedRegion
            dim
            locked={making}
            className="size-full"
          >
            <TemplateWall
              route={route}
              wall={wall}
              settings={settledSettings}
              photo={settledPhoto}
              selectedId={sideBySide ? selectedId : null}
              onPick={sideBySide ? selectTemplate : openPreview}
            />
          </ShareLockedRegion>
        </div>
      )}
      editor={(sideBySide || previewing) && (
        <TemplateEditor
          sideBySide={sideBySide}
          data={route.data}
          settings={settings}
          backgroundImage={backgroundImage}
          settledPhoto={settledPhoto}
          templateId={selectedId}
          templateIds={getStepTemplates(wall.templateIds, filter, selectedId)}
          // Whether a video preview of Trail Recap plays by itself.
          autoPlay={false}
          adjusting={adjusting}
          backRef={editorBackRef}
          onAdjustingChange={setAdjusting}
          onTemplateChange={selectTemplate}
          // Keeps the editor, and with it the video, when a tablet is turned to the phone layout.
          onMake={() => openPreview(selectedId)}
          onClose={closePreview}
        />
      )}
    />
  )
}
