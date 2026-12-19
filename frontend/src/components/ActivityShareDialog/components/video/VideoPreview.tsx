'use client'

import clsx from 'clsx'
import { type PointerEvent as ReactPointerEvent, useRef } from 'react'
import type { VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'
import { useVideoPreviewLoop } from '../../useVideoPreviewLoop'

const PREVIEW_SCALE = 0.5

interface Props {
  template: VideoTemplate;
  renderer: VideoFrameRenderer | null;
  paused: boolean;
  /** Set while the background image can be dragged; receives the delta in preview (CSS) pixels. */
  onPan?: (deltaX: number, deltaY: number, previewSize: { width: number; height: number; }) => void;
}

/** Looping preview of the selected video template; drag pans the background image when `onPan` is set. */
export function VideoPreview({ template, renderer, paused, onPan }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lastPointRef = useRef<{ x: number; y: number; } | null>(null)

  useVideoPreviewLoop(canvasRef, {
    renderer,
    size: template.size,
    durationMs: renderer?.durationMs ?? template.duration.defaultMs,
    scale: PREVIEW_SCALE,
    paused,
  })

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!onPan) {
      return
    }
    // Stop the browser from starting a text selection while the photo is dragged.
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    lastPointRef.current = {
      x: event.clientX,
      y: event.clientY 
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const last = lastPointRef.current
    if (!onPan || !last) {
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    lastPointRef.current = {
      x: event.clientX,
      y: event.clientY 
    }
    onPan(event.clientX - last.x, event.clientY - last.y, {
      width: rect.width,
      height: rect.height 
    })
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    lastPointRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div
      className={clsx('size-full overflow-hidden rounded-md bg-(--mantine-color-dark-8)', onPan && 'cursor-grab touch-none select-none active:cursor-grabbing')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none size-full"
      />
    </div>
  )
}
