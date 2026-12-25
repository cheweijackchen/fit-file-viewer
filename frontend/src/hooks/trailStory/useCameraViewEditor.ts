'use client'

import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { cameraViewRamps, cameraViewRegion, type CameraOrbit, type CameraViewValues, placeCameraViews, type TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import type { FlyoverTravelPacing, StageView, VideoFrameRenderer } from '@/lib/shareVideo/types'
import { type CameraSuggestion, suggestCameraViews } from '@/lib/trailStory/cameraSuggestions'
import { cameraTravel, findViewSlot, type ViewSlot, retimeCameraView, viewShareAt } from '@/lib/trailStory/cameraTimeline'
import type { TrailStoryTimelineParts } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import type { useTrailStoryPlayer } from './useTrailStoryPlayer'

/** Wheel and drag keep changing the view; the camera is rebuilt once they pause. */
export const APPLY_DELAY_MS = 250

type Player = Pick<ReturnType<typeof useTrailStoryPlayer>, 'getTime' | 'getView' | 'seek' | 'pause' | 'setAdjust' | 'scheduleDraw'>

interface Params {
  renderer: VideoFrameRenderer | null;
  player: Player;
  durationMs: number;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
  /** Of the route on screen; null without one. */
  data: ShareRenderData | null;
  /** A changed view makes a finished video stale. */
  onApplied: () => void;
}

/**
 * Adding, selecting and adjusting the custom camera views. Every change is stored at once; while a gesture goes on
 * only the picture follows it, and the camera is rebuilt when it pauses. Call it once, at page level.
 */
export function useCameraViewEditor({ renderer, player, durationMs, timelineParts, travelPacing, data, onApplied }: Params) {
  const views = useTrailStoryStore.use.cameraViews()
  const selectedId = useTrailStoryStore.use.selectedCameraViewId()
  const { updateSettings, selectCameraView } = useTrailStoryActions()
  const totalMs = renderer?.durationMs ?? durationMs
  const travel = useMemo(() => cameraTravel(totalMs, timelineParts), [totalMs, timelineParts])
  const region = useMemo(() => cameraViewRegion(travel), [travel])
  const { placed, unplaced } = useMemo(() => placeCameraViews(views, travel), [views, travel])
  const ramps = useMemo(() => cameraViewRamps(placed, travel), [placed, travel])
  const selected = placed.find(view => view.id === selectedId) ?? null
  const allSuggestions = useMemo(() => (data
    ? suggestCameraViews({
      data,
      durationMs: totalMs,
      timelineParts,
      travelPacing,
    })
    : []), [data, totalMs, timelineParts, travelPacing])
  // A place that has a view needs no suggestion; it comes back when the view goes.
  const suggestions = useMemo(() => allSuggestions.filter(
    suggestion => !placed.some(view => suggestion.arrivalMs >= view.startMs && suggestion.arrivalMs <= view.endMs),
  ), [allSuggestions, placed])
  /** Terrain hides the moving point from the picked pitch, so the camera looks from higher up. */
  const raised = useMemo(() => {
    const view = placed.find(item => item.id === selectedId)
    return !!view && !!renderer?.viewCameraAt?.(view.startMs, views)?.raised
  }, [renderer, views, placed, selectedId])
  const applyTimer = useRef<number | null>(null)
  const dirty = useRef(false)

  /** Read from the store, so several changes within one task see each other. */
  const stored = () => useTrailStoryStore.getState().cameraViews
  const current = () => placeCameraViews(stored(), travel).placed

  function clearTimer() {
    if (applyTimer.current !== null) {
      window.clearTimeout(applyTimer.current)
      applyTimer.current = null
    }
  }

  function apply() {
    clearTimer()
    if (!dirty.current) {
      return
    }
    dirty.current = false
    renderer?.setCameraViews?.(stored())
    player.setAdjust(null)
    player.scheduleDraw()
    onApplied()
  }
  /** The delayed apply must see the newest renderer. */
  const applyRef = useRef(apply)
  useEffect(() => {
    applyRef.current = apply
  })

  function write(cameraViews: ReturnType<typeof stored>) {
    dirty.current = true
    updateSettings({ cameraViews })
  }

  /** Draws what the stored views give at `tMs`, before the camera has been rebuilt with them. */
  function showLive(tMs: number) {
    const camera: CameraOrbit | null | undefined = renderer?.viewCameraAt?.(tMs, stored())
    if (camera) {
      player.setAdjust(camera)
    }
  }

  function select(id: string) {
    const view = current().find(item => item.id === id)
    if (!view) {
      return
    }
    apply()
    selectCameraView(id)
    // Seek before pausing: pausing draws too, and it must not draw the old position.
    player.seek(view.startMs)
    player.pause()
  }

  function deselect() {
    apply()
    selectCameraView(null)
  }

  /** Stores a new view in `slot` and selects it; `values` as picked, or those of the camera given. */
  function insert(slot: ViewSlot, values: CameraViewValues) {
    if (slot.kind !== 'here' && slot.kind !== 'nearby') {
      return
    }
    const id = `view-${Date.now().toString(36)}-${stored().length}`
    write([...stored(), {
      ...values,
      id,
      arrivalShare: viewShareAt(slot.startMs, travel),
      holdMs: slot.endMs - slot.startMs,
    }])
    apply()
    select(id)
  }

  function add() {
    const slot = findViewSlot(current(), region, player.getTime())
    if (!renderer || (slot.kind !== 'here' && slot.kind !== 'nearby')) {
      return
    }
    // A free view on screen is what the user means; panning is left out, a view always looks at the moving point.
    const onScreen = (slot.kind === 'here' ? player.getView() : null) ?? renderer.viewAt?.(slot.startMs)
    const values = onScreen && renderer.viewValuesAt?.(slot.startMs, onScreen)
    if (values) {
      insert(slot, values)
    }
  }

  function addSuggestion({ arrivalMs, view }: CameraSuggestion) {
    if (renderer) {
      insert(findViewSlot(current(), region, arrivalMs), view)
    }
  }

  function remove(id: string) {
    write(stored().filter(view => view.id !== id))
    selectCameraView(null)
    apply()
  }

  /** Call `apply` when the gesture ends. */
  function retime(id: string, range: TimeRange) {
    const view = current().find(item => item.id === id)
    if (!view || (Math.abs(view.startMs - range.startMs) < 1 && Math.abs(view.endMs - range.endMs) < 1)) {
      return
    }
    write(retimeCameraView(stored(), id, range, travel))
    selectCameraView(id)
    // The adjust is set first: the seek then draws once, with both.
    showLive(range.startMs)
    player.seek(range.startMs)
  }

  /** A gesture on the map while a view is selected: it turns, tilts or zooms, never pans. */
  function orbit(update: (view: StageView) => StageView) {
    const view = current().find(item => item.id === useTrailStoryStore.getState().selectedCameraViewId)
    const full = view && renderer?.viewAt?.(view.startMs)
    const shown = view && renderer?.viewCameraAt?.(view.startMs, stored())
    if (!view || !full || !shown) {
      return
    }
    // From the stored pitch, not the one raised for terrain, so zooming never changes it for good.
    const next = update({
      ...full,
      bearingDeg: shown.bearingDeg,
      distanceM: shown.distanceM,
      pitchDeg: view.pitchDeg,
    })
    const values = renderer?.viewValuesAt?.(view.startMs, next, view)
    if (!values) {
      return
    }
    write(stored().map(item => (item.id === view.id
      ? {
        ...item,
        ...values,
      }
      : item)))
    showLive(view.startMs)
    clearTimer()
    applyTimer.current = window.setTimeout(() => applyRef.current(), APPLY_DELAY_MS)
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    // A control that used the key itself has prevented the default.
    if (!selected || event.defaultPrevented) {
      return
    }
    if (event.key === 'Escape') {
      deselect()
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !(event.target as HTMLElement).closest?.('input, textarea, [contenteditable]')) {
      event.preventDefault()
      remove(selected.id)
    }
  })
  useEffect(() => {
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  // A new renderer already has the views; its timeline may differ, so nothing stays selected.
  const reset = useEffectEvent(() => {
    dirty.current = false
    player.setAdjust(null)
    selectCameraView(null)
  })
  useEffect(() => {
    reset()
  }, [renderer])

  useEffect(() => clearTimer, [])

  return {
    totalMs,
    travel,
    region,
    placed,
    unplaced,
    ramps,
    selected,
    raised,
    select,
    deselect,
    add,
    addSuggestion,
    suggestions,
    remove,
    retime,
    orbit,
    apply,
  }
}

export type CameraViewEditor = ReturnType<typeof useCameraViewEditor>
