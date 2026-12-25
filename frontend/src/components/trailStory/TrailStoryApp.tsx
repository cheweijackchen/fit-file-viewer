'use client'

import { Center, Loader } from '@mantine/core'
import { Dropzone } from '@mantine/dropzone'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import clsx from 'clsx'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { useTrailStoryCapability } from '@/hooks/trailStory/useTrailStoryCapability'
import { useTrailStoryExport } from '@/hooks/trailStory/useTrailStoryExport'
import { useTrailStoryFullscreen } from '@/hooks/trailStory/useTrailStoryFullscreen'
import { useTrailStoryLabels } from '@/hooks/trailStory/useTrailStoryLabels'
import { useTrailStoryLeaveGuard } from '@/hooks/trailStory/useTrailStoryLeaveGuard'
import { useTrailStoryPlayer } from '@/hooks/trailStory/useTrailStoryPlayer'
import { useTrailStoryRenderer } from '@/hooks/trailStory/useTrailStoryRenderer'
import { useTrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { FRAME_SIZES } from '@/lib/shareVideo/videoSize'
import { IDLE_FRAME_SIZE } from '@/lib/trailStory/idleStageRenderer'
import type { StageLayout } from '@/lib/trailStory/stageLayout'
import type { TrailStoryStep } from '@/store/trailStory/trailStorySlice'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { InfoPanel } from './InfoPanel'
import { LeaveConfirmModal } from './LeaveConfirmModal'
import { ExportStep } from './panel/export/ExportStep'
import { SettingsPanel } from './panel/SettingsPanel'
import { CameraStep } from './panel/steps/CameraStep'
import { MapStep } from './panel/steps/MapStep'
import { MediaStep } from './panel/steps/MediaStep'
import { RouteStep } from './panel/steps/RouteStep'
import { StyleStep } from './panel/steps/StyleStep'
import { TimeStep } from './panel/steps/TimeStep'
import { CameraDock } from './playbar/camera/CameraDock'
import { TIMELINE_TAB_ID } from './playbar/camera/TimelineTab'
import { PreviewStage } from './preview/PreviewStage'
import { StepNav } from './StepNav'
import classes from './trailStory.module.scss'
import { TrailStoryHeader } from './TrailStoryHeader'
import { TrailStoryNavDrawer } from './TrailStoryNavDrawer'

/** Matches Tailwind's `lg` breakpoint. */
const DESKTOP_QUERY = '(min-width: 64em)'

export function TrailStoryApp() {
  const t = useTranslations('trail-story')
  const isDesktop = useMediaQuery(DESKTOP_QUERY, true, { getInitialValueInEffect: false })
  const [menuOpened, menu] = useDisclosure(false)
  const [guideDismissed, setGuideDismissed] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  const route = useTrailStoryStore.use.route()
  const activeStep = useTrailStoryStore.use.activeStep()
  const infoOpen = useTrailStoryStore.use.infoOpen()
  const durationMs = useTrailStoryStore.use.durationMs()
  const aspect = useTrailStoryStore.use.aspect()
  const quality = useTrailStoryStore.use.quality()
  const fps = useTrailStoryStore.use.fps()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const cameraMode = useTrailStoryStore.use.cameraMode()
  const cameraDistance = useTrailStoryStore.use.cameraDistance()
  const cameraPitchDeg = useTrailStoryStore.use.cameraPitchDeg()
  const timelineOpen = useTrailStoryStore.use.cameraTimelineOpen()
  const {
    setActiveStep, toggleStep, setInfoOpen, updateSettings, removeRoute, setCameraTimelineOpen, flashCameraTimeline,
  } = useTrailStoryActions()
  const [dockHeight, setDockHeight] = useState(72)
  const [tabWidth, setTabWidth] = useState(0)

  const loader = useTrailStoryRouteLoader()
  const labels = useTrailStoryLabels()
  const labelLanguage = useLocale().startsWith('zh') ? 'zh' : 'en'
  const { data, template, renderer, idleRenderer, isPending, baseMapFailed, overlayFailed, shownBaseMap } = useTrailStoryRenderer(labels, labelLanguage)
  const capability = useTrailStoryCapability({
    aspect,
    quality,
    fps,
  })
  const video = useTrailStoryExport({
    template,
    renderer,
    activityName: route?.name ?? '',
  })
  const making = video.state.status === 'making'
  const { ref: fullscreenRef, active: isFullscreen, toggle: toggleFullscreen } = useTrailStoryFullscreen()

  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [layout, setLayout] = useState<StageLayout | null>(null)
  const size = template?.size ?? FRAME_SIZES[aspect]
  const player = useTrailStoryPlayer({
    canvas,
    renderer: data ? renderer : idleRenderer,
    size: data ? template?.size ?? null : IDLE_FRAME_SIZE,
    layout,
    resetKey: data,
    // Without a route there is no video camera, so settings must not move the map back.
    cameraKey: data ? `${aspect} ${cameraMode} ${cameraDistance} ${cameraPitchDeg} ${travelPacing} ${JSON.stringify(timelineParts)}` : '',
    disabled: making,
  })

  const cameraViews = useCameraViewEditor({
    renderer: data ? renderer : null,
    player,
    durationMs,
    timelineParts,
    travelPacing,
    data: data ?? null,
    onApplied: video.reset,
  })

  // Narrow screens start with the panel closed, so it does not cover the upload guide.
  useEffect(() => {
    if (!window.matchMedia(DESKTOP_QUERY).matches && !useTrailStoryStore.getState().route) {
      setActiveStep(null)
    }
  }, [setActiveStep])

  // On narrow screens the info sheet and the settings sheet share one place.
  const panelStep = isDesktop || !infoOpen ? activeStep : null
  const sheetOpen = !isDesktop && (infoOpen || panelStep !== null)
  // The overhead camera takes no views; they stay for when it is left.
  const overhead = cameraMode === 'overhead'
  // A sheet leaves no room for the timeline.
  const timelineShown = timelineOpen && !!data && !sheetOpen && !making && !overhead

  useEffect(() => {
    if (panelStep === 'camera' && isDesktop) {
      setCameraTimelineOpen(true)
    }
  }, [panelStep, isDesktop, setCameraTimelineOpen])

  // A view cannot be adjusted without its timeline in sight.
  const dropSelection = useEffectEvent(() => cameraViews.deselect())
  useEffect(() => {
    if (!timelineShown) {
      dropSelection()
    }
  }, [timelineShown])

  const leaveGuard = useTrailStoryLeaveGuard(making)

  // The route step and the upload guide show the error themselves.
  const notifyLoadError = useEffectEvent((message: string) => {
    if ((route || guideDismissed) && panelStep !== 'route') {
      notifications.show({
        color: 'orange',
        message,
      })
    }
  })
  useEffect(() => {
    if (loader.errorMessage) {
      notifyLoadError(loader.errorMessage)
    }
  }, [loader.errorMessage])

  // The panel may be closed (or on another step) when the map fails.
  const notifyMapError = useEffectEvent(() => {
    if (panelStep !== 'map') {
      notifications.show({
        color: 'orange',
        message: t('map.loadFailed'),
      })
    }
  })
  useEffect(() => {
    if (baseMapFailed) {
      notifyMapError()
    }
  }, [baseMapFailed])

  const notifyOverlayError = useEffectEvent(() => {
    if (panelStep !== 'map') {
      notifications.show({
        color: 'orange',
        message: t('map.overlayFailed'),
      })
    }
  })
  useEffect(() => {
    if (overlayFailed) {
      notifyOverlayError()
    }
  }, [overlayFailed])

  // Says when making starts and ends, never each frame.
  const status = video.state.status
  const announcement = status === 'idle' ? '' : t(`export.descriptions.${status}`)
  const notifyExportEnd = useEffectEvent((ended: 'done' | 'failed') => {
    if (panelStep !== 'export') {
      notifications.show({
        color: ended === 'done' ? 'teal' : 'orange',
        message: t(`export.descriptions.${ended}`),
      })
    }
  })
  useEffect(() => {
    if (status === 'done' || status === 'failed') {
      notifyExportEnd(status)
    }
  }, [status])

  function handleSelectStep(step: TrailStoryStep) {
    if (!isDesktop && infoOpen) {
      setInfoOpen(false)
      setActiveStep(step)
      return
    }
    toggleStep(step)
  }

  function handleClosePanel() {
    // The close button is about to unmount; the focus goes back to the step that opened the sheet.
    rootRef.current?.querySelector<HTMLElement>(`[data-step="${panelStep}"]`)?.focus()
    setActiveStep(null)
  }

  function handleShowTimeline() {
    if (!isDesktop) {
      // The button goes away with the sheet; the focus goes on to the tab of the timeline.
      document.getElementById(TIMELINE_TAB_ID)?.focus()
      setActiveStep(null)
      setInfoOpen(false)
    }
    flashCameraTimeline()
  }

  function handleToggleTimeline() {
    if (!timelineShown && !isDesktop) {
      setActiveStep(null)
      setInfoOpen(false)
    }
    setCameraTimelineOpen(!timelineShown)
  }

  function handleTogglePlay() {
    if (!player.isPlaying) {
      cameraViews.deselect()
    }
    player.toggle()
  }

  function handleSeek(tMs: number) {
    if (cameraViews.selected) {
      cameraViews.deselect()
    }
    player.seek(tMs)
  }

  function handleStart() {
    cameraViews.deselect()
    // Draws the video's view one last time, before the exporter takes the map over.
    player.exitView()
    video.start()
  }

  function handleAdjust() {
    video.reset()
    setActiveStep('style')
  }

  function handleDismissGuide() {
    // The close button is about to unmount; keep the focus on the page.
    rootRef.current?.querySelector<HTMLElement>('[data-step="route"]')?.focus()
    setGuideDismissed(true)
  }

  function handleRemoveRoute() {
    video.reset()
    removeRoute()
    setGuideDismissed(false)
  }

  function handleDrop(files: File[]) {
    if (!making && files[0]) {
      void loader.loadFile(files[0])
    }
  }

  const sheetClass = 'max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:h-(--sheet-h) max-lg:overflow-hidden max-lg:rounded-t-2xl'

  function renderStep(step: TrailStoryStep) {
    switch (step) {
      case 'route':
        return (
          <RouteStep
            loader={loader}
            // A file still being read would land right after the removal.
            removeDisabled={making || loader.loading}
            onRemove={handleRemoveRoute}
          />
        )
      case 'time':
        return <TimeStep />
      case 'style':
        return <StyleStep />
      case 'map':
        return (
          <MapStep
            loadFailed={baseMapFailed}
            overlayFailed={overlayFailed}
          />
        )
      case 'camera':
        return (
          <CameraStep
            addViewDisabled={!data || making}
            onAddView={handleShowTimeline}
          />
        )
      case 'media':
        return <MediaStep />
      case 'export':
        return (
          <ExportStep
            state={video.state}
            support={capability.support}
            unsupportedReason={capability.reason}
            supports={capability.supports}
            hasRoute={!!route}
            ready={!!renderer && !isPending && !loader.loading}
            durationMs={durationMs}
            aspect={aspect}
            quality={quality}
            fps={fps}
            onOutputChange={updateSettings}
            onStart={handleStart}
            onCancel={video.cancel}
            onAdjust={handleAdjust}
            onGoToRoute={() => setActiveStep('route')}
          />
        )
    }
  }

  const exportDescription = panelStep === 'export' && announcement ? announcement : undefined

  return (
    <div
      ref={rootRef}
      className={clsx('flex h-dvh flex-col overflow-hidden', classes.root)}
    >
      <TrailStoryHeader
        isDesktop={isDesktop}
        infoOpen={infoOpen}
        locked={making}
        onOpenMenu={menu.open}
        onNavigate={leaveGuard.handleNavigate}
        onToggleInfo={() => setInfoOpen(!infoOpen)}
      />
      <TrailStoryNavDrawer
        opened={menuOpened}
        isDesktop={isDesktop}
        locked={making}
        onClose={menu.close}
        onNavigate={leaveGuard.handleNavigate}
      />
      <LeaveConfirmModal
        opened={leaveGuard.confirming}
        onStay={leaveGuard.stay}
        onLeave={leaveGuard.leave}
      />
      <div
        aria-live="polite"
        data-testid="export-announcer"
        className="sr-only"
      >
        {announcement}
      </div>

      <Dropzone
        enablePointerEvents
        activateOnClick={false}
        activateOnKeyboard={false}
        useFsAccessApi={false}
        classNames={{
          root: 'flex min-h-0 flex-1 flex-col rounded-none! border-0! bg-transparent! p-0! cursor-default!',
          inner: 'flex min-h-0 flex-1 max-lg:flex-col',
        }}
        onDrop={handleDrop}
      >
        <StepNav
          className="max-lg:order-last lg:order-first"
          activeStep={panelStep}
          locked={making}
          onSelect={handleSelectStep}
        />

        <div
          className={clsx(
            'relative flex min-h-0 min-w-0 flex-1',
            // Leaves room for the floating playbar (72px and an 8px gap on both sides) and the tab on it (28px).
            sheetOpen ? '[--sheet-h:min(380px,60%,100%_-_116px)]' : '[--sheet-h:0px]',
          )}
        >
          {panelStep && (
            <SettingsPanel
              className={clsx('lg:w-80 lg:shrink-0 lg:border-0 lg:border-r lg:border-solid lg:border-(--ts-border)', sheetClass)}
              step={panelStep}
              description={exportDescription}
              locked={making}
              compact={!isDesktop}
              onStepChange={setActiveStep}
              onClose={handleClosePanel}
            >
              {renderStep(panelStep)}
            </SettingsPanel>
          )}

          {/* Also what goes fullscreen, so it needs its own background, and no sheet is in sight there. */}
          <main
            ref={fullscreenRef}
            className={clsx('relative flex min-h-0 min-w-0 flex-1 flex-col bg-(--ts-canvas)', isFullscreen && '[--sheet-h:0px]')}
          >
            <PreviewStage
              shownBaseMap={shownBaseMap}
              className="flex-1"
              hasRoute={!!route}
              aspect={size.width / size.height}
              compact={!isDesktop}
              routePoints={data?.trackPoints}
              loader={loader}
              guideDismissed={guideDismissed}
              canExplore={!!player.canExplore && !making}
              isFreeView={!!player.isFreeView}
              controlsHidden={sheetOpen && !isFullscreen}
              subscribeOrientation={player.subscribeOrientation}
              isFullscreen={isFullscreen}
              dockHeight={data ? dockHeight : undefined}
              tabWidth={data && !overhead ? tabWidth : 0}
              hasTrackball={timelineShown}
              adjusting={!!cameraViews.selected}
              getView={player.getView}
              onToggleFullscreen={toggleFullscreen}
              onDismissGuide={handleDismissGuide}
              onCanvas={setCanvas}
              onLayout={setLayout}
              onMoveView={cameraViews.selected ? cameraViews.orbit : player.moveView}
              onExitView={player.exitView}
            />
            {data && (
              <CameraDock
                className="absolute inset-x-2 bottom-2 z-10 max-lg:bottom-[calc(var(--sheet-h)+0.5rem)]"
                editor={cameraViews}
                expanded={timelineShown}
                tabHidden={overhead}
                data={data}
                durationMs={durationMs}
                timelineParts={timelineParts}
                travelPacing={travelPacing}
                compact={!isDesktop}
                isPlaying={player.isPlaying}
                disabled={making || !renderer}
                getTime={player.getTime}
                subscribeTime={player.subscribeTime}
                onToggleExpanded={handleToggleTimeline}
                onHeight={setDockHeight}
                onTabWidth={setTabWidth}
                onToggle={handleTogglePlay}
                onSeek={handleSeek}
              />
            )}
            {data && !renderer && (
              <Center className="pointer-events-none absolute inset-0">
                <Loader />
              </Center>
            )}
          </main>

          {infoOpen && (
            <InfoPanel
              shownBaseMap={shownBaseMap}
              className={clsx('lg:w-80 lg:shrink-0 lg:border-l', sheetClass)}
              step={activeStep}
              route={route}
              compact={!isDesktop}
              onClose={() => setInfoOpen(false)}
            />
          )}
        </div>
      </Dropzone>
    </div>
  )
}
