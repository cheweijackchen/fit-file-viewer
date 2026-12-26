'use client'

import clsx from 'clsx'
import type { Ref } from 'react'
import type { PreviewPoint, PreviewSize } from '@/lib/shareVideo/types'
import classes from './SharePreview.module.scss'
import { useBackgroundGestures } from '../useBackgroundGestures'

export type PreviewBackdrop = 'dark' | 'light' | 'checker'
export type PreviewSurface = PreviewBackdrop | 'checkerDark'

interface Props {
  canvasRef: Ref<HTMLCanvasElement>;
  backdrop: PreviewSurface;
  /** Set while the background photo can be dragged; the delta is in preview (CSS) pixels. */
  onPan?: (deltaX: number, deltaY: number, previewSize: PreviewSize) => void;
  /** Set while the background photo can be zoomed (pinch / wheel); the anchor is in preview pixels from the top-left. */
  onZoom?: (scale: number, anchor: PreviewPoint, previewSize: PreviewSize) => void;
}

/** Fills its parent (the parent decides the 9:16 size). */
export function SharePreview({ canvasRef, backdrop, onPan, onZoom }: Props) {
  const { containerRef, handlers } = useBackgroundGestures({
    onPan,
    onZoom
  })

  return (
    <div
      ref={containerRef}
      className={clsx(classes.preview, classes[backdrop], 'size-full', (onPan || onZoom) && 'cursor-grab touch-none select-none active:cursor-grabbing')}
      {...handlers}
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none size-full"
      />
    </div>
  )
}
