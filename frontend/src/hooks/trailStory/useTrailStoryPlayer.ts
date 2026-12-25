'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { createPlayerController } from '@/lib/trailStory/playerController'
import {
  computeVideoStage,
  PAUSED_STAGE_SCALE,
  placeStageCanvas,
  PLAYING_STAGE_SCALE,
  type StageLayout,
} from '@/lib/trailStory/stageLayout'

interface Params {
  /** The element itself (keep it in state via a callback ref), so a late-mounted canvas is picked up. */
  canvas: HTMLCanvasElement | null;
  renderer: Pick<VideoFrameRenderer, 'durationMs' | 'drawStage' | 'viewAt'> | null;
  /** Template size in pixels. */
  size: { width: number; height: number; } | null;
  /** Where the frame and the map canvas sit on screen. */
  layout: StageLayout | null;
  /** A different value (the route data) rewinds to the start. */
  resetKey?: unknown;
  /** A different value (the camera settings) leaves the free view. */
  cameraKey?: string;
  /** While true nothing is drawn and playback cannot start (the exporter owns the shared map). */
  disabled?: boolean;
}

export function useTrailStoryPlayer({ canvas, renderer, size, layout, resetKey, cameraKey, disabled = false }: Params) {
  const [controller] = useState(createPlayerController)
  const { isPlaying, displayMs, canExplore, isFreeView } = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const width = size?.width
  const height = size?.height
  const layoutRef = useRef(layout)

  // Order matters: these run before the target is set, so it is never drawn while disabled.
  useEffect(() => {
    controller.setDisabled(disabled)
  }, [controller, disabled])

  useEffect(() => {
    controller.reset()
  }, [controller, resetKey])

  useEffect(() => {
    controller.exitView()
  }, [controller, cameraKey])

  useEffect(() => {
    const handleVisibility = () => controller.setHidden(document.hidden)
    handleVisibility()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [controller])

  useEffect(() => {
    layoutRef.current = layout
    if (canvas && layout) {
      placeStageCanvas(canvas, layout)
      controller.redraw()
    }
  }, [controller, canvas, layout])

  useEffect(() => {
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !renderer?.drawStage || width === undefined || height === undefined) {
      return
    }
    controller.setTarget({
      durationMs: renderer.durationMs,
      viewAt: renderer.viewAt,
      draw(tMs, { playing, view, adjust }) {
        const current = layoutRef.current
        const stage = current && computeVideoStage(current, {
          width,
          height,
        }, playing ? PLAYING_STAGE_SCALE : PAUSED_STAGE_SCALE)
        if (!current || !stage) {
          return false
        }
        // Assigning a canvas size clears it, so only when it changed; it is redrawn in the same task.
        if (canvas.width !== stage.width || canvas.height !== stage.height) {
          canvas.width = stage.width
          canvas.height = stage.height
        }
        canvas.dataset.frameWidth = String(stage.frame.width)
        placeStageCanvas(canvas, current)
        return renderer.drawStage?.(ctx, tMs, {
          ...stage,
          view,
          adjust,
        })
      },
    })
    return () => controller.setTarget(null)
  }, [controller, canvas, renderer, width, height])

  return {
    isPlaying,
    displayMs,
    canExplore,
    isFreeView,
    durationMs: renderer?.durationMs ?? 0,
    play: controller.play,
    pause: controller.pause,
    toggle: controller.toggle,
    seek: controller.seek,
    moveView: controller.moveView,
    exitView: controller.exitView,
    getTime: controller.getTime,
    subscribeTime: controller.subscribeTime,
    subscribeOrientation: controller.subscribeOrientation,
    setAdjust: controller.setAdjust,
    scheduleDraw: controller.scheduleDraw,
    getView: controller.getView,
  }
}
