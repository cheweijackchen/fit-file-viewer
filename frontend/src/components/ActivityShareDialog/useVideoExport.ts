'use client'

import { notifications } from '@mantine/notifications'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import { encodeShareVideo, getShareVideoFileName } from '@/lib/shareVideo/encode'
import type { VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'

const VIDEO_MIME_TYPE = 'video/mp4'

type ExportState =
  | { status: 'idle'; }
  | { status: 'encoding'; progress: number; }
  | { status: 'done'; }

interface Params {
  /** Null while no video template is selected. */
  template: VideoTemplate | null;
  /** Null until the fonts are ready; the export is bound to the renderer it started with. */
  renderer: VideoFrameRenderer | null;
  activityName: string;
  /** Commits (or clears) the file the download / share handlers act on. */
  setFile: (file: File | null) => void;
}

function isAbort(error: unknown, signal: AbortSignal): boolean {
  return signal.aborted || (error instanceof DOMException && error.name === 'AbortError')
}

/**
 * Explicit video export: `start` encodes, `cancel` aborts. Any change of the renderer (= any option)
 * aborts a running encode and drops a finished file, because the file would no longer match the preview.
 */
export function useVideoExport({ template, renderer, activityName, setFile }: Params) {
  const t = useTranslations('fit-file-viewer.share')
  // The state belongs to one renderer; for any other renderer it reads as idle.
  const [owned, setOwned] = useState<{ renderer: VideoFrameRenderer; state: ExportState; } | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const errorMessage = t('video.errors.encodeFailed')

  useEffect(() => () => {
    abortRef.current?.abort()
    abortRef.current = null
    setFile(null)
  }, [renderer, setFile])

  const state: ExportState = owned && owned.renderer === renderer ? owned.state : { status: 'idle' }

  const start = useCallback(() => {
    if (!template || !renderer || abortRef.current) {
      return
    }
    const controller = new AbortController()
    abortRef.current = controller
    // An invalidated (aborted by a renderer change) encode must not touch the state any more.
    const update = (next: ExportState) => {
      if (abortRef.current === controller) {
        setOwned({
          renderer,
          state: next 
        })
      }
    }
    update({
      status: 'encoding',
      progress: 0 
    })
    encodeShareVideo({
      template,
      renderer,
      signal: controller.signal,
      onProgress: (progress) => {
        update({
          status: 'encoding',
          progress 
        })
      },
    })
      .then((blob) => {
        if (abortRef.current !== controller || controller.signal.aborted) {
          return
        }
        setFile(new File([blob], getShareVideoFileName(activityName, template.id), { type: VIDEO_MIME_TYPE }))
        update({ status: 'done' })
      })
      .catch((error: unknown) => {
        if (abortRef.current === controller && !isAbort(error, controller.signal)) {
          console.error(error)
          notifications.show({
            message: errorMessage,
            color: 'red' 
          })
        }
        update({ status: 'idle' })
      })
      .finally(() => {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
      })
  }, [renderer, template, activityName, setFile, errorMessage])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
  }, [])

  return {
    state,
    start,
    cancel 
  }
}
