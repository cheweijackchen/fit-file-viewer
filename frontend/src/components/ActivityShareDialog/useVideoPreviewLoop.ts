'use client'

import { type RefObject, useEffect, useRef } from 'react'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'

interface Params {
  renderer: VideoFrameRenderer | null;
  size: { width: number; height: number; };
  durationMs: number;
  /** Canvas pixels per template pixel (drawing stays in template units). */
  scale: number;
  /** Stops the loop (e.g. while encoding) and keeps the last frame. */
  paused?: boolean;
}

/** Loops the animation on `canvasRef`; stops on unmount and while the tab is hidden. */
export function useVideoPreviewLoop(canvasRef: RefObject<HTMLCanvasElement | null>, { renderer, size, durationMs, scale, paused = false }: Params) {
  // Survives renderer swaps (dragging the background) so the animation does not restart.
  const startRef = useRef<number | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !renderer) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    const pixelWidth = Math.round(size.width * scale)
    const pixelHeight = Math.round(size.height * scale)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    let frame = 0

    function draw(now: number) {
      startRef.current ??= now
      ctx!.save()
      ctx!.scale(scale, scale)
      renderer!.drawFrame(ctx!, (now - startRef.current) % durationMs)
      ctx!.restore()
    }

    function tick(now: number) {
      draw(now)
      frame = requestAnimationFrame(tick)
    }

    function start() {
      cancelAnimationFrame(frame)
      if (!paused && !document.hidden) {
        frame = requestAnimationFrame(tick)
      }
    }

    function handleVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(frame)
      } else {
        start()
      }
    }

    // Paint right away so a changed option shows up even while paused.
    draw(startRef.current ?? performance.now())
    start()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [canvasRef, renderer, size, durationMs, scale, paused])
}
