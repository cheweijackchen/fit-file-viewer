'use client'

import { useEffect, useState } from 'react'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'

interface Params {
  renderer: VideoFrameRenderer | null;
  /** Pixel size the preview draws at. */
  size: { width: number; height: number; };
  /** false stops (aborts) the preload and reports not loading, e.g. while the video is exported with the same map. */
  enabled?: boolean;
}

export interface VideoPreloadState {
  /** true from the renderer being set until its preload finished (always false without `preload`). */
  loading: boolean;
  /** 0..1 */
  progress: number;
}

interface Tracked {
  renderer: VideoFrameRenderer | null;
  progress: number;
  done: boolean;
}

/**
 * Runs `renderer.preload` for the selected template whenever the renderer changes. The previous run is aborted
 * (template switch, option change, unmount). A failed preload only logs: the preview then plays without warm-up.
 */
export function useVideoPreload({ renderer, size, enabled = true }: Params): VideoPreloadState {
  const { width, height } = size
  const [tracked, setTracked] = useState<Tracked>({
    renderer: null,
    progress: 0,
    done: false 
  })

  useEffect(() => {
    if (!renderer?.preload || !enabled) {
      return
    }
    const controller = new AbortController()
    function update(patch: Partial<Tracked>) {
      if (!controller.signal.aborted) {
        setTracked(previous => ({
          ...previous,
          renderer,
          ...patch 
        }))
      }
    }
    update({
      progress: 0,
      done: false 
    })
    renderer.preload({
      size: {
        width,
        height 
      },
      signal: controller.signal,
      onProgress: progress => update({ progress }),
    }).then(
      () => update({
        progress: 1,
        done: true 
      }),
      (error: unknown) => {
        if (!controller.signal.aborted) {
          console.warn('Preview preload failed; playing without warm-up', error)
          update({ done: true })
        }
      },
    )
    return () => controller.abort()
  }, [renderer, width, height, enabled])

  if (!renderer?.preload || !enabled) {
    return {
      loading: false,
      progress: 1 
    }
  }
  const mine = tracked.renderer === renderer
  return {
    loading: !(mine && tracked.done),
    progress: mine ? tracked.progress : 0,
  }
}
