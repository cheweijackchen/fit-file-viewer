'use client'

import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { cameraViewRamps, cameraViewRegion, type CameraOrbit, type CameraViewValues, placeCameraViews, type TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import type { FlyoverTravelPacing, StageView, VideoFrameRenderer } from '@/lib/shareVideo/types'
import { type CameraSuggestion, suggestCameraViews } from '@/lib/trailStory/cameraSuggestions'
import {
  cameraTravel,
  findSuggestionSlot,
  findViewSlot,
  isPlaceTaken,
  retimeCameraView,
  type ViewDragMode,
  viewShareAt,
  type ViewSlot,
} from '@/lib/trailStory/cameraTimeline'
import { computeViewLimits } from '@/lib/trailStory/freeView'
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
    suggestion => !isPlaceTaken(placed, suggestion.arrivalMs),
  ), [allSuggestions, placed])
  // The renderer builds its camera again once the terrain is there, which changes what it raises.
  const [cameraBuilds, setCameraBuilds] = useState(0)
  useEffect(() => renderer?.subscribeCamera?.(() => setCameraBuilds(count => count + 1)), [renderer])
  /** Terrain hides the moving point from the picked pitch, so the camera looks from higher up. */
  const raised = useMemo(() => {
    const view = cameraBuilds >= 0 ? placed.find(item => item.id === selectedId) : undefined
    return !!view && !!renderer?.viewCameraAt?.(view.startMs, views)?.raised
  }, [renderer, views, placed, selectedId, cameraBuilds])
  const applyTimer = useRef<number | null>(null)
  const dirty = useRef(false)
  /**
   * Where the keyboard focus belongs once the timeline has rendered: a view, or with null the add button. Only set
   * for actions from the keyboard, as moving the focus would scroll a phone around.
   */
  const focusRequestRef = useRef<{ viewId: string | null; } | null>(null)

  /** A free view with its range unlocked can be far farther out than a view in the video may be. */
  function capped(view: StageView | null) {
    if (!view || !data) {
      return view
    }
    const { maxDistanceM } = computeViewLimits(data.trackPoints)
    return view.distanceM > maxDistanceM
      ? {
        ...view,
        distanceM: maxDistanceM,
      }
      : view
  }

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

  /** Applies once the changes pause (a wheel, a held key). */
  function applySoon() {
    clearTimer()
    applyTimer.current = window.setTimeout(() => applyRef.current(), APPLY_DELAY_MS)
  }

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

  function deselect(fromKeyboard = false) {
    const id = useTrailStoryStore.getState().selectedCameraViewId
    apply()
    selectCameraView(null)
    if (fromKeyboard && id) {
      focusRequestRef.current = { viewId: id }
    }
  }

  /** Stores a new view in `slot` and selects it; `values` as picked, or those of the camera given. */
  function insert(slot: ViewSlot, values: CameraViewValues, fromKeyboard: boolean) {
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
    if (fromKeyboard) {
      focusRequestRef.current = { viewId: id }
    }
  }

  function add(fromKeyboard = false) {
    const slot = findViewSlot(current(), region, player.getTime())
    if (!renderer || (slot.kind !== 'here' && slot.kind !== 'nearby')) {
      return
    }
    // A free view on screen is what the user means; panning is left out, a view always looks at the moving point.
    const onScreen = capped(player.getView()) ?? renderer.viewAt?.(slot.startMs)
    const values = onScreen && renderer.viewValuesAt?.(slot.startMs, onScreen)
    if (values) {
      insert(slot, values, fromKeyboard)
    }
  }

  function addSuggestion({ arrivalMs, view }: CameraSuggestion, fromKeyboard = false) {
    if (renderer) {
      insert(findSuggestionSlot(current(), region, arrivalMs), view, fromKeyboard)
    }
  }

  function remove(id: string, fromKeyboard = false) {
    const order = current()
    const index = order.findIndex(view => view.id === id)
    const neighbor = order[index + 1] ?? order[index - 1]
    write(stored().filter(view => view.id !== id))
    selectCameraView(null)
    apply()
    if (fromKeyboard) {
      focusRequestRef.current = { viewId: neighbor?.id ?? null }
    }
  }

  /**
   * Drags the view `id` to `range`; `base` is what was stored when the drag began. Call `apply` or `applySoon`
   * afterwards.
   */
  function retime(id: string, range: TimeRange, base: ReturnType<typeof stored>, mode: ViewDragMode) {
    const next = retimeCameraView(base, id, range, travel, mode)
    const unchanged = stored().every((view, i) => view.arrivalShare === next[i]?.arrivalShare && view.holdMs === next[i].holdMs)
    if (unchanged) {
      return
    }
    write(next)
    selectCameraView(id)
    const placedAt = current().find(view => view.id === id)?.startMs ?? range.startMs
    // The adjust is set first: the seek then draws once, with both.
    showLive(placedAt)
    player.seek(placedAt)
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
    applySoon()
  }

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    // A control that used the key itself has prevented the default.
    if (!selected || event.defaultPrevented) {
      return
    }
    if (event.key === 'Escape') {
      deselect(true)
    } else if ((event.key === 'Delete' || event.key === 'Backspace') && !(event.target as HTMLElement).closest?.('input, textarea, [contenteditable]')) {
      event.preventDefault()
      remove(selected.id, true)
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
    applySoon,
    /** What is stored now, to base a drag on. */
    stored,
    focusRequestRef,
  }
}

export type CameraViewEditor = ReturnType<typeof useCameraViewEditor>
