'use client'

import { Button } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { IconVideo } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useFreeViewGestures } from '@/hooks/trailStory/useFreeViewGestures'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import type { GeoPoint } from '@/lib/shareImage/types'
import type { StageView } from '@/lib/shareVideo/types'
import { computeViewLimits } from '@/lib/trailStory/freeView'
import { computeStageLayout, type StageLayout } from '@/lib/trailStory/stageLayout'
import { EmptyRouteCard } from './EmptyRouteCard'
import { PreviewControls } from './PreviewControls'
import classes from './PreviewStage.module.scss'

/** Room around the frame; on narrow screens the playbar lies over the bottom of the map. */
const DESKTOP_INSETS = {
  top: 16,
  right: 16,
  bottom: 16,
  left: 16,
}
const COMPACT_INSETS = {
  top: 12,
  right: 12,
  bottom: 88,
  left: 12,
}
const NO_POINTS: readonly GeoPoint[] = []

interface Props {
  className?: string;
  hasRoute: boolean;
  /** Width / height of the exported video. */
  aspect: number;
  /** Narrow screens. */
  compact: boolean;
  /** The route, which limits how far the free view can go. */
  routePoints?: readonly GeoPoint[];
  loader: TrailStoryRouteLoader;
  /** The upload guide was closed; files can still be dropped on the page. */
  guideDismissed: boolean;
  onDismissGuide: () => void;
  onCanvas: (canvas: HTMLCanvasElement | null) => void;
  onLayout: (layout: StageLayout) => void;
  /** A free view can be started. */
  canExplore: boolean;
  isFreeView: boolean;
  /** No room for the map controls (a sheet covers the lower half). */
  controlsHidden: boolean;
  onMoveView: (update: (view: StageView) => StageView) => void;
  onExitView: () => void;
}

export function PreviewStage({
  className, hasRoute, aspect, compact, routePoints = NO_POINTS, loader, guideDismissed, onDismissGuide, onCanvas,
  onLayout, canExplore, isFreeView, controlsHidden, onMoveView, onExitView,
}: Props) {
  const t = useTranslations('trail-story.preview')
  const { ref, width, height } = useElementSize()
  const helpId = useId()
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const layout = useMemo(() => computeStageLayout({
    width,
    height,
  }, compact ? COMPACT_INSETS : DESKTOP_INSETS, aspect), [width, height, compact, aspect])
  const limits = useMemo(() => computeViewLimits(routePoints), [routePoints])

  useEffect(() => {
    onLayout(layout)
  }, [layout, onLayout])

  useFreeViewGestures({
    element: canvas,
    frameHeight: layout.frame.height,
    limits,
    onMove: onMoveView,
  })

  const handleCanvas = useCallback((element: HTMLCanvasElement | null) => {
    setCanvas(element)
    onCanvas(element)
  }, [onCanvas])

  function handleExit() {
    // The button is about to unmount; keep the focus on the map.
    canvas?.focus()
    onExitView()
  }

  return (
    <div
      ref={ref}
      className={clsx('relative min-h-0 overflow-hidden bg-(--ts-canvas)', className)}
    >
      {hasRoute && (
        <>
          <canvas
            // Stable, or React would detach and re-attach it on every render.
            ref={handleCanvas}
            tabIndex={0}
            role="application"
            aria-label={t('canvasLabel')}
            aria-describedby={helpId}
            width={0}
            height={0}
            className={clsx('peer absolute block touch-none select-none outline-none', (canExplore || isFreeView) && 'cursor-grab active:cursor-grabbing')}
          />
          <div className="pointer-events-none absolute inset-0 hidden border-2 border-solid border-(--mantine-color-yellow-5) peer-focus-visible:block" />
          <span
            id={helpId}
            className="sr-only"
          >
            {t('canvasHelp')}
          </span>
          {!isFreeView && layout.frame.width > 0 && (
            <div
              aria-hidden
              data-testid="frame-mask"
              className={clsx('pointer-events-none absolute', classes.mask)}
              style={{
                left: layout.frame.x,
                top: layout.frame.y,
                width: layout.frame.width,
                height: layout.frame.height,
              }}
            />
          )}
          {isFreeView && (
            <Button
              variant="default"
              size="sm"
              leftSection={(
                <IconVideo
                  aria-hidden
                  size={16}
                />
              )}
              className="absolute! top-8 left-1/2 h-11! -translate-x-1/2 shadow-md lg:h-9!"
              onClick={handleExit}
            >
              {t('exitFreeView')}
            </Button>
          )}
          {!controlsHidden && (
            <PreviewControls
              className={clsx('absolute right-3', classes.controls)}
              disabled={!canExplore && !isFreeView}
              limits={limits}
              onMove={onMoveView}
            />
          )}
          <span className="pointer-events-none absolute top-1 right-2 rounded-sm bg-(--ts-surface) px-1.5 py-0.5 text-[10px] text-(--ts-muted)">
            {t('attribution')}
          </span>
        </>
      )}
      {!hasRoute && !guideDismissed && (
        <div className="absolute inset-3 flex items-center justify-center lg:inset-4">
          <EmptyRouteCard
            compact={compact}
            loader={loader}
            onClose={onDismissGuide}
          />
        </div>
      )}
    </div>
  )
}
