'use client'

import clsx from 'clsx'
import { useRef } from 'react'
import type { PreviewPoint, PreviewSize, VideoFrameRenderer, VideoTemplate } from '@/lib/shareVideo/types'
import { useBackgroundGestures } from '../../useBackgroundGestures'
import { useVideoPreviewLoop } from '../../useVideoPreviewLoop'

const PREVIEW_SCALE = 0.5

interface Props {
  template: VideoTemplate;
  renderer: VideoFrameRenderer | null;
  paused: boolean;
  /** Set while the background image can be dragged; receives the delta in preview (CSS) pixels. */
  onPan?: (deltaX: number, deltaY: number, previewSize: PreviewSize) => void;
  /** Set while the background image can be zoomed (pinch / wheel); anchor is in preview pixels from the top-left. */
  onZoom?: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => void;
}

/** Looping preview of the selected video template; drag pans and pinch / wheel zooms the background image when set. */
export function VideoPreview({ template, renderer, paused, onPan, onZoom }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { containerRef, handlers } = useBackgroundGestures({
    onPan,
    onZoom 
  })

  useVideoPreviewLoop(canvasRef, {
    renderer,
    size: template.size,
    durationMs: renderer?.durationMs ?? template.duration.defaultMs,
    scale: PREVIEW_SCALE,
    paused,
  })

  return (
    <div
      ref={containerRef}
      className={clsx('size-full overflow-hidden rounded-md bg-(--mantine-color-dark-8)', (onPan || onZoom) && 'cursor-grab touch-none select-none active:cursor-grabbing')}
      {...handlers}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none size-full"
      />
    </div>
  )
}
