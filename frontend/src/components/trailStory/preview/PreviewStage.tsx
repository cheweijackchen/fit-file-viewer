'use client'

import { Button } from '@mantine/core'
import { useElementSize } from '@mantine/hooks'
import { IconVideo } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useId, useMemo, useState } from 'react'
import { useFreeViewGestures, ZOOM_STEP } from '@/hooks/trailStory/useFreeViewGestures'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import type { GeoPoint } from '@/lib/shareImage/types'
import type { FlyoverBaseMap, StageView } from '@/lib/shareVideo/types'
import { computeViewLimits, rotateView, zoomView } from '@/lib/trailStory/freeView'
import { IDLE_FRAME_SIZE, IDLE_VIEW_LIMITS } from '@/lib/trailStory/idleStageRenderer'
import { getMapSources } from '@/lib/trailStory/mapSources'
import type { OrientationListener } from '@/lib/trailStory/playerController'
import { computeStageLayout, type StageLayout } from '@/lib/trailStory/stageLayout'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { EmptyRouteCard } from './EmptyRouteCard'
import { MapAttribution } from './MapAttribution'
import { PreviewControls } from './PreviewControls'
import classes from './PreviewStage.module.scss'

/** Room around the frame; the playbar lies over the bottom of the map (72px and 8px above and below it). */
const DESKTOP_INSETS = {
  top: 8,
  right: 8,
  bottom: 88,
  left: 8,
}
/** Without a route there is no frame to keep in sight: the map is centered on the whole area. */
const NO_INSETS = {
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
}
/** On narrow screens the right side also keeps the frame's title and stats clear of the map controls (8 + 46 + 6). */
const COMPACT_INSETS = {
  top: 8,
  right: 60,
  bottom: 88,
  left: 8,
}
/** Height of the map controls on narrow screens, with and without the fullscreen button. */
const COMPACT_CONTROLS_HEIGHT = {
  fullscreen: 208,
  plain: 144,
}
/** The settings sheet of narrow screens: `--sheet-h` in TrailStoryApp. */
const SHEET_HEIGHT = {
  max: 380,
  share: 0.6,
}

interface Props {
  /** The basemap on screen. */
  shownBaseMap: FlyoverBaseMap;
  className?: string;
  hasRoute: boolean;
  /** Width / height of the exported video. */
  aspect: number;
  /** Narrow screens. */
  compact: boolean;
  /** The route, which limits how far the free view can go; absent = the limits of the map of Taiwan. */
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
  /** Follows the camera on screen. */
  subscribeOrientation: (listener: OrientationListener) => () => void;
  isFullscreen: boolean;
  /** Absent where the browser has no fullscreen mode. */
  onToggleFullscreen?: () => void;
  onMoveView: (update: (view: StageView) => StageView) => void;
  onExitView: () => void;
}

export function PreviewStage({
  shownBaseMap,
  className, hasRoute, aspect, compact, routePoints, loader, guideDismissed, onDismissGuide, onCanvas,
  onLayout, canExplore, isFreeView, controlsHidden, subscribeOrientation, isFullscreen, onToggleFullscreen, onMoveView, onExitView,
}: Props) {
  const t = useTranslations('trail-story.preview')
  const { ref, width, height } = useElementSize()
  const terrainEnabled = useTrailStoryStore.use.terrainEnabled()
  const peakLabels = useTrailStoryStore.use.peakLabels()
  const placeNames = useTrailStoryStore.use.placeNames()
  const contourLines = useTrailStoryStore.use.contourLines()
  const sourceIds = getMapSources({
    baseMap: shownBaseMap,
    hasRoute,
    terrainEnabled,
    peakLabels,
    placeNames,
    contourLines,
  })
  const sources = sourceIds.map(id => t(`sources.${id}`))
  const shortSources = sourceIds.filter(id => id !== 'terrain').map(id => t(`shortSources.${id}`)).join(' · ')
  const helpId = useId()
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const controlsHeight = onToggleFullscreen ? COMPACT_CONTROLS_HEIGHT.fullscreen : COMPACT_CONTROLS_HEIGHT.plain
  const layout = useMemo(() => {
    const area = {
      width,
      height,
    }
    if (!hasRoute) {
      return computeStageLayout(area, NO_INSETS, IDLE_FRAME_SIZE.width / IDLE_FRAME_SIZE.height)
    }
    if (!compact) {
      return computeStageLayout(area, DESKTOP_INSETS, aspect)
    }
    // A square or landscape frame is short enough to stay in sight above an open sheet and its playbar.
    if (controlsHidden && aspect >= 1) {
      const sheetHeight = Math.max(0, Math.min(SHEET_HEIGHT.max, height * SHEET_HEIGHT.share, height - COMPACT_INSETS.bottom))
      return computeStageLayout(area, {
        ...COMPACT_INSETS,
        right: COMPACT_INSETS.left,
        bottom: sheetHeight + COMPACT_INSETS.bottom,
      }, aspect)
    }
    // A landscape frame is short on a phone: it gets the full width, below the map controls instead of beside them.
    const insets = aspect > 1
      ? {
        ...COMPACT_INSETS,
        top: controlsHeight,
        right: COMPACT_INSETS.left,
      }
      : COMPACT_INSETS
    return computeStageLayout(area, insets, aspect)
  }, [width, height, hasRoute, compact, aspect, controlsHeight, controlsHidden])
  const limits = useMemo(() => (routePoints ? computeViewLimits(routePoints) : IDLE_VIEW_LIMITS), [routePoints])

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
      <canvas
        // Stable, or React would detach and re-attach it on every render.
        ref={handleCanvas}
        tabIndex={0}
        role="application"
        aria-label={t(hasRoute ? 'canvasLabel' : 'idleMapLabel')}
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
        {t(hasRoute ? 'canvasHelp' : 'idleCanvasHelp')}
      </span>
      {hasRoute && !isFreeView && layout.frame.width > 0 && (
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
      {hasRoute && isFreeView && (
        <Button
          variant="default"
          size="sm"
          leftSection={(
            <IconVideo
              aria-hidden
              size={16}
            />
          )}
          className="absolute! top-2 left-1/2 h-11! -translate-x-1/2 shadow-md lg:h-9!"
          onClick={handleExit}
        >
          {t('exitFreeView')}
        </Button>
      )}
      {!hasRoute && !guideDismissed && (
        // Only the card takes the pointer; the map around it stays usable.
        <div
          className={clsx(
            'pointer-events-none absolute inset-2 flex items-center justify-center *:pointer-events-auto lg:inset-4',
            // Keeps the card below the map controls, which narrow screens have no room for beside it.
            !controlsHidden && (onToggleFullscreen ? 'max-lg:pt-52' : 'max-lg:pt-36'),
          )}
        >
          <EmptyRouteCard
            compact={compact}
            loader={loader}
            onClose={onDismissGuide}
          />
        </div>
      )}
      {!controlsHidden && (
        <PreviewControls
          className="absolute top-2 right-2"
          disabled={!canExplore && !isFreeView}
          subscribeOrientation={subscribeOrientation}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
          onZoomIn={() => onMoveView(view => zoomView(view, ZOOM_STEP, limits))}
          onZoomOut={() => onMoveView(view => zoomView(view, 1 / ZOOM_STEP, limits))}
          onResetNorth={() => onMoveView(view => rotateView(view, -view.bearingDeg))}
          onTurn={(bearingDeltaDeg, pitchDeltaDeg) => onMoveView(view => rotateView(view, bearingDeltaDeg, pitchDeltaDeg))}
        />
      )}
      {/* Without a route there is nothing to credit until the map is drawn (never without WebGL). */}
      {(hasRoute || canExplore || isFreeView) && (
        // Above the sheet, and above the playbar once a route is loaded.
        <MapAttribution
          shortText={shortSources}
          text={sources.join(t('sourceSeparator'))}
          className={clsx(
            'absolute! right-2',
            hasRoute ? 'bottom-[calc(var(--sheet-h,0px)+5.25rem)]' : 'bottom-[calc(var(--sheet-h,0px)+0.5rem)]',
          )}
        />
      )}
    </div>
  )
}
