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
import {
  computeViewLimits,
  isWithinViewLimits,
  rotateView,
  unlockedViewLimits,
  zoomView,
} from '@/lib/trailStory/freeView'
import { IDLE_FRAME_SIZE, IDLE_VIEW_LIMITS } from '@/lib/trailStory/idleStageRenderer'
import { getMapSources } from '@/lib/trailStory/mapSources'
import type { OrientationListener } from '@/lib/trailStory/playerController'
import {
  computeClearLayout,
  computeLayoutWithControl,
  computeStageLayout,
  type StageLayout,
  type StageObstacle,
} from '@/lib/trailStory/stageLayout'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { EmptyRouteCard } from './EmptyRouteCard'
import { MapAttribution } from './MapAttribution'
import { PreviewControls } from './PreviewControls'
import classes from './PreviewStage.module.scss'
import { RangeLockToggle } from './RangeLockToggle'
import { Trackball } from './Trackball'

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
/** The playbar's height without the camera timeline. */
const DEFAULT_DOCK_HEIGHT = 72
/** The camera timeline's tab on top of the dock: its height and distance from the dock's left edge. */
const TAB = {
  height: 28,
  left: 16,
}
/** The map controls and the trackball as they are placed over the preview. */
const CONTROLS = {
  desktop: {
    width: 36,
    fullscreen: 158,
    plain: 112,
  },
  compact: {
    width: 46,
    fullscreen: 208,
    plain: 144,
  },
}
const TRACKBALL = {
  desktop: {
    size: 88,
    right: 8,
    lift: 52,
  },
  compact: {
    size: 52,
    right: 6,
    lift: 48,
  },
}
/** Height of the map controls on narrow screens, with and without the fullscreen button. */
const COMPACT_CONTROLS_HEIGHT = {
  fullscreen: 208,
  plain: 144,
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
  /** The free view on screen; null while the video's camera is. */
  getView: () => StageView | null;
  /** Height of what floats over the bottom of the map: the playbar, with or without the camera timeline. */
  dockHeight?: number;
  /** Width of the camera timeline's tab on the dock; 0 without one. */
  tabWidth?: number;
  /** The camera timeline is unfolded, so the trackball may show up: its room is settled here, not on selection. */
  hasTrackball?: boolean;
  /** A camera view is being adjusted: drags turn and tilt, and the trackball shows. */
  adjusting?: boolean;
}

export function PreviewStage({
  shownBaseMap,
  className, hasRoute, aspect, compact, routePoints, loader, guideDismissed, onDismissGuide, onCanvas,
  onLayout, canExplore, isFreeView, controlsHidden, subscribeOrientation, isFullscreen, onToggleFullscreen, onMoveView, onExitView, getView,
  dockHeight = DEFAULT_DOCK_HEIGHT, tabWidth = 0, hasTrackball = false, adjusting = false,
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
  const { ref: attributionRef, width: attributionWidth, height: attributionHeight } = useElementSize<HTMLButtonElement>()
  const hasFullscreen = !!onToggleFullscreen
  const controlsHeight = onToggleFullscreen ? COMPACT_CONTROLS_HEIGHT.fullscreen : COMPACT_CONTROLS_HEIGHT.plain
  const { layout, spot } = useMemo(() => {
    const area = {
      width,
      height,
    }
    if (!hasRoute) {
      return {
        layout: computeStageLayout(area, NO_INSETS, IDLE_FRAME_SIZE.width / IDLE_FRAME_SIZE.height),
        spot: null,
      }
    }
    // The dock keeps an 8px gap above and below.
    const room = { bottom: dockHeight + 16 }
    // A landscape frame is short on a phone: it gets the full width, below the map controls instead of beside them.
    let insets = DESKTOP_INSETS
    if (compact) {
      insets = aspect > 1
        ? {
          ...COMPACT_INSETS,
          top: controlsHeight,
          right: COMPACT_INSETS.left,
        }
        : COMPACT_INSETS
    }
    insets = {
      ...insets,
      ...room,
    }
    // What floats over the map: the frame gives way only where it would be covered. An open sheet covers the map and
    // must never resize it, whatever the aspect: the layout ignores the sheet.
    const size = compact ? 'compact' : 'desktop'
    const dockTop = height - 8 - dockHeight
    const controls = CONTROLS[size]
    const obstacles: StageObstacle[] = [{
      left: width - 8 - controls.width,
      top: 8,
      right: width - 8,
      bottom: hasFullscreen ? controls.fullscreen : controls.plain,
      gap: 2,
    }]
    const tabRight = 8 + TAB.left + tabWidth
    if (tabWidth) {
      obstacles.push({
        left: 8 + TAB.left,
        top: dockTop - TAB.height,
        right: tabRight,
        bottom: dockTop,
        gap: 8,
      })
    }
    // The content box: 6px of padding on each side, and it sits 4px above the dock.
    const attributionLeft = width - 8 - attributionWidth - 12
    if (attributionWidth) {
      obstacles.push({
        left: attributionLeft,
        top: dockTop - 4 - attributionHeight,
        right: width - 8,
        bottom: dockTop - 4,
        gap: 4,
      })
    }
    if (!hasTrackball) {
      return {
        layout: computeClearLayout(area, insets, aspect, obstacles),
        spot: null,
      }
    }
    const { size: diameter, right, lift } = TRACKBALL[size]
    const aboveDock = dockTop - diameter - 2
    return computeLayoutWithControl(area, insets, aspect, obstacles, {
      size: diameter,
      floor: dockTop,
      spots: [
        {
          x: width - right - diameter,
          y: height - dockHeight - lift - diameter,
        },
        // Below the frame: beside the attribution, else beside the tab.
        {
          x: attributionLeft - 8 - diameter,
          y: aboveDock,
        },
        {
          x: tabRight + 12,
          y: aboveDock,
        },
      ],
    })
  }, [
    width, height, hasRoute, compact, aspect, controlsHeight, hasFullscreen, dockHeight, tabWidth, hasTrackball,
    attributionWidth, attributionHeight,
  ])
  let helpKey: 'idleCanvasHelp' | 'canvasHelp' | 'adjustHelp' = 'idleCanvasHelp'
  if (hasRoute) {
    helpKey = adjusting ? 'adjustHelp' : 'canvasHelp'
  }
  const routeLimits = useMemo(() => (routePoints ? computeViewLimits(routePoints) : IDLE_VIEW_LIMITS), [routePoints])
  // The route whose range was lifted: another route, or none, is locked again.
  const [unlockedRoute, setUnlockedRoute] = useState<readonly GeoPoint[]>()
  const unlocked = !!routePoints && unlockedRoute === routePoints
  // A camera view being adjusted keeps the route's own limits.
  const limits = unlocked && !adjusting ? unlockedViewLimits(routeLimits) : routeLimits

  useEffect(() => {
    onLayout(layout)
  }, [layout, onLayout])

  useFreeViewGestures({
    element: canvas,
    frameHeight: layout.frame.height,
    limits,
    onMove: onMoveView,
    orbitOnly: adjusting,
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

  function handleToggleRange() {
    if (!unlocked) {
      setUnlockedRoute(routePoints)
      return
    }
    setUnlockedRoute(undefined)
    const view = getView()
    if (view && !isWithinViewLimits(view, routeLimits)) {
      handleExit()
    }
  }

  return (
    <div
      ref={ref}
      className={clsx('relative min-h-0 overflow-hidden bg-(--ts-canvas)', className)}
      style={{ '--dock-h': `${dockHeight}px` } as React.CSSProperties}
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
        className={clsx('peer absolute block touch-none select-none outline-none', (canExplore || isFreeView || adjusting) && 'cursor-grab active:cursor-grabbing')}
      />
      <div className="pointer-events-none absolute inset-0 hidden border-2 border-solid border-(--mantine-color-yellow-5) peer-focus-visible:block" />
      <span
        id={helpId}
        className="sr-only"
      >
        {t(helpKey)}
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
        <div className="absolute top-2 left-1/2 flex w-max -translate-x-1/2 gap-1">
          <Button
            variant="default"
            size="sm"
            leftSection={(
              <IconVideo
                aria-hidden
                size={16}
              />
            )}
            // The narrowest screens have no room for the icon beside the padlock and the map controls.
            classNames={{ section: 'max-[359px]:hidden!' }}
            className="h-11! shadow-md max-[359px]:px-3! lg:h-9!"
            onClick={handleExit}
          >
            {t('exitFreeView')}
          </Button>
          <RangeLockToggle
            unlocked={unlocked}
            onToggle={handleToggleRange}
          />
        </div>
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
      {adjusting && spot && (
        <Trackball
          className="absolute"
          style={{
            left: spot.x,
            top: spot.y,
          }}
          subscribeOrientation={subscribeOrientation}
          onTurn={(bearingDeltaDeg, pitchDeltaDeg) => onMoveView(view => rotateView(view, bearingDeltaDeg, pitchDeltaDeg))}
        />
      )}
      {/* Without a route there is nothing to credit until the map is drawn (never without WebGL). */}
      {(hasRoute || canExplore || isFreeView) && (
        // Above the sheet, and above the playbar once a route is loaded.
        <MapAttribution
          ref={attributionRef}
          shortText={shortSources}
          text={sources.join(t('sourceSeparator'))}
          className={clsx(
            'absolute! right-2',
            hasRoute ? 'bottom-[calc(var(--sheet-h,0px)+var(--dock-h)+0.75rem)]' : 'bottom-[calc(var(--sheet-h,0px)+0.5rem)]',
          )}
        />
      )}
    </div>
  )
}
