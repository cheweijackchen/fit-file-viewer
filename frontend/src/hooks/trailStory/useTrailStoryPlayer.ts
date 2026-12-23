'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { drawAndDetectMap } from '@/lib/trailStory/mapFrame'
import { createPlayerController } from '@/lib/trailStory/playerController'

interface Params {
  /** The element itself (keep it in state via a callback ref), so a late-mounted canvas is picked up. */
  canvas: HTMLCanvasElement | null;
  renderer: VideoFrameRenderer | null;
  /** Template size in pixels (drawing stays in these units). */
  size: { width: number; height: number; } | null;
  /** Canvas pixels per template pixel. */
  scale: number;
  /** A different value (the route data) rewinds to the start. */
  resetKey?: unknown;
  /** While true nothing is drawn and playback cannot start (the exporter owns the shared map). */
  disabled?: boolean;
}

export function useTrailStoryPlayer({ canvas, renderer, size, scale, resetKey, disabled = false }: Params) {
  const [controller] = useState(createPlayerController)
  const { isPlaying, displayMs } = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const width = size?.width
  const height = size?.height

  // Order matters: these run before the target is set, so it is never drawn while disabled.
  useEffect(() => {
    controller.setDisabled(disabled)
  }, [controller, disabled])

  useEffect(() => {
    controller.reset()
  }, [controller, resetKey])

  useEffect(() => {
    const handleVisibility = () => controller.setHidden(document.hidden)
    handleVisibility()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [controller])

  useEffect(() => {
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !renderer || width === undefined || height === undefined) {
      return
    }
    const pixelWidth = Math.round(width * scale)
    const pixelHeight = Math.round(height * scale)
    controller.setTarget({
      durationMs: renderer.durationMs,
      draw(tMs) {
        // Assigning a canvas size clears it, so only when it changed.
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
          canvas.width = pixelWidth
          canvas.height = pixelHeight
        }
        ctx.save()
        ctx.scale(scale, scale)
        const mapDrawn = drawAndDetectMap(ctx, {
          width,
          height,
        }, () => renderer.drawFrame(ctx, tMs))
        ctx.restore()
        return mapDrawn
      },
    })
    return () => controller.setTarget(null)
  }, [controller, canvas, renderer, width, height, scale])

  return {
    isPlaying,
    displayMs,
    durationMs: renderer?.durationMs ?? 0,
    play: controller.play,
    pause: controller.pause,
    toggle: controller.toggle,
    seek: controller.seek,
    getTime: controller.getTime,
    subscribeTime: controller.subscribeTime,
  }
}
