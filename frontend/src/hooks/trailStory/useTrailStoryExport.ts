'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { encodeShareVideo, getShareVideoFileName } from '@/lib/shareVideo/encode'
import type { VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'

export type TrailStoryExportState =
  | { status: 'idle'; }
  | { status: 'making'; progress: number; doneFrames: number; totalFrames: number; }
  | { status: 'done'; file: File; }
  | { status: 'failed'; progress: number; }

const IDLE: TrailStoryExportState = { status: 'idle' }

interface Params {
  template: VideoTemplate | null;
  renderer: VideoFrameRenderer | null;
  activityName: string;
}

/** Tells apart videos of one route made with different output settings, e.g. `1920x1080-60fps`. */
function formatVideoSpec({ size, outputSize = size, fps }: VideoTemplate): string {
  return `${outputSize.width}x${outputSize.height}-${fps}fps`
}

/**
 * Makes the MP4. The state belongs to one template + renderer: any settings change aborts a running encode and
 * drops the result. Call it where it stays mounted while the panel is collapsed.
 */
export function useTrailStoryExport({ template, renderer, activityName }: Params) {
  const [owned, setOwned] = useState<{ renderer: VideoFrameRenderer; template: VideoTemplate; state: TrailStoryExportState; } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [renderer, template])

  const state = owned && owned.renderer === renderer && owned.template === template ? owned.state : IDLE

  const start = useCallback(() => {
    if (!renderer || !template || abortRef.current) {
      return
    }
    const controller = new AbortController()
    abortRef.current = controller
    const totalFrames = Math.round(renderer.durationMs / 1000 * template.fps) + 1
    let progress = 0
    // A cancelled or superseded run must not touch the state any more.
    const update = (next: TrailStoryExportState) => {
      if (abortRef.current === controller) {
        setOwned({
          renderer,
          template,
          state: next,
        })
      }
    }
    const making = (): TrailStoryExportState => ({
      status: 'making',
      progress,
      doneFrames: Math.round(progress * totalFrames),
      totalFrames,
    })

    update(making())
    encodeShareVideo({
      template,
      renderer,
      signal: controller.signal,
      onProgress: (fraction) => {
        progress = fraction
        update(making())
      },
    })
      .then((blob) => {
        update({
          status: 'done',
          file: new File([blob], getShareVideoFileName(activityName, template.id, formatVideoSpec(template)), { type: blob.type }),
        })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error)
          update({
            status: 'failed',
            progress,
          })
        }
      })
      .finally(() => {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
      })
  }, [renderer, template, activityName])

  /** Also the way back to idle from done / failed. */
  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setOwned(null)
  }, [])

  return {
    state,
    start,
    cancel: reset,
    reset,
  }
}
