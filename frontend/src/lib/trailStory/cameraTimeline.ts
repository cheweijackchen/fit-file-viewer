/** The rules of placing, moving and stretching custom camera views on the timeline, and of carrying them over. */
import {
  CAMERA_VIEW_HOLD_MS,
  CAMERA_VIEW_MIN_GAP_MS,
  type FlyoverCameraView,
  placeCameraViews,
  type PlacedCameraView,
  type TimeRange,
} from '@/lib/shareVideo/flyover/cameraViews'
import { computeFlyoverSegments } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { resolvePartSeconds, resolveTrailTravelPacing, type TrailStoryTimelineParts } from './settings'
import type { ShareRenderData } from '../shareImage/types'

export const NEW_VIEW_HOLD_MS = 2000
export const VIEW_STEP_MS = 100

export type ViewDragMode = 'move' | 'start' | 'end'

export type ViewSlot =
  /** `here` = at the playhead; `nearby` = the nearest room. */
  | { kind: 'here' | 'nearby'; startMs: number; endMs: number; }
  /** `inside` = the playhead is on a view; `full` = no room anywhere. */
  | { kind: 'inside' | 'full'; }

/** The travel part of the video, where views live; the same parts the camera is built from. */
export function cameraTravel(durationMs: number, timelineParts: TrailStoryTimelineParts): TimeRange {
  const { introEnd, travelEnd } = computeFlyoverSegments(durationMs, resolvePartSeconds(timelineParts))
  return {
    startMs: introEnd,
    endMs: travelEnd,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

const snap = (ms: number) => Math.round(ms / VIEW_STEP_MS) * VIEW_STEP_MS

/** The room one view may use: up to its neighbors, inside the region. */
export function viewBounds(placed: readonly PlacedCameraView[], id: string, region: TimeRange): TimeRange {
  const i = placed.findIndex(view => view.id === id)
  return {
    startMs: i > 0 ? placed[i - 1].endMs + CAMERA_VIEW_MIN_GAP_MS : region.startMs,
    endMs: i >= 0 && i < placed.length - 1 ? placed[i + 1].startMs - CAMERA_VIEW_MIN_GAP_MS : region.endMs,
  }
}

/** Dragging a view (`move`) or one of its edges, where the other edge stays. */
export function dragView(origin: TimeRange, mode: ViewDragMode, deltaMs: number, bounds: TimeRange): TimeRange {
  const { startMs, endMs } = origin
  // Whole steps from where the drag began, so that no movement gives the origin back.
  const delta = snap(deltaMs)
  if (mode === 'start') {
    return {
      startMs: clamp(startMs + delta, Math.max(bounds.startMs, endMs - CAMERA_VIEW_HOLD_MS.max), endMs - CAMERA_VIEW_HOLD_MS.min),
      endMs,
    }
  }
  if (mode === 'end') {
    return {
      startMs,
      endMs: clamp(endMs + delta, startMs + CAMERA_VIEW_HOLD_MS.min, Math.min(bounds.endMs, startMs + CAMERA_VIEW_HOLD_MS.max)),
    }
  }
  const length = endMs - startMs
  const moved = clamp(startMs + delta, bounds.startMs, Math.max(bounds.startMs, bounds.endMs - length))
  return {
    startMs: moved,
    endMs: moved + length,
  }
}

/** Where "add view" would put a new one when the playhead is at `tMs`. */
export function findViewSlot(placed: readonly PlacedCameraView[], region: TimeRange, tMs: number): ViewSlot {
  if (placed.some(view => tMs >= view.startMs && tMs <= view.endMs)) {
    return { kind: 'inside' }
  }
  const free: TimeRange[] = []
  let cursor = region.startMs
  for (const view of placed) {
    free.push({
      startMs: cursor,
      endMs: view.startMs - CAMERA_VIEW_MIN_GAP_MS,
    })
    cursor = view.endMs + CAMERA_VIEW_MIN_GAP_MS
  }
  free.push({
    startMs: cursor,
    endMs: region.endMs,
  })
  const usable = free.filter(range => range.endMs - range.startMs >= CAMERA_VIEW_HOLD_MS.min)
  const around = usable.find(range => tMs >= range.startMs && tMs <= range.endMs)
  if (around) {
    const startMs = Math.min(tMs, around.endMs - CAMERA_VIEW_HOLD_MS.min)
    return {
      kind: Math.abs(startMs - tMs) < 1 ? 'here' : 'nearby',
      startMs,
      endMs: Math.min(startMs + NEW_VIEW_HOLD_MS, around.endMs),
    }
  }
  const distance = (range: TimeRange) => Math.max(range.startMs - tMs, tMs - range.endMs)
  const nearest = [...usable].sort((a, b) => distance(a) - distance(b))[0]
  if (!nearest) {
    return { kind: 'full' }
  }
  const startMs = tMs < nearest.startMs ? nearest.startMs : Math.max(nearest.startMs, nearest.endMs - NEW_VIEW_HOLD_MS)
  return {
    kind: 'nearby',
    startMs,
    endMs: Math.min(startMs + NEW_VIEW_HOLD_MS, nearest.endMs),
  }
}

export const viewShareAt = (ms: number, travel: TimeRange) => (ms - travel.startMs) / (travel.endMs - travel.startMs)

/** A place this close to a view is that view's: no other fits in between. */
export function isPlaceTaken(placed: readonly PlacedCameraView[], tMs: number): boolean {
  const reach = CAMERA_VIEW_MIN_GAP_MS + 1
  return placed.some(view => tMs >= view.startMs - reach && tMs <= view.endMs + reach)
}

/** Where the view suggested at `tMs` goes. Room farther off is another place, so it counts as none. */
export function findSuggestionSlot(placed: readonly PlacedCameraView[], region: TimeRange, tMs: number): ViewSlot {
  const slot = findViewSlot(placed, region, tMs)
  const near = (slot.kind === 'here' || slot.kind === 'nearby') && Math.abs(slot.startMs - tMs) <= CAMERA_VIEW_MIN_GAP_MS
  return near ? slot : { kind: 'full' }
}

/** Far below anything visible: only tells which of two views comes first. */
const ORDER_STEP_SHARE = 1e-9

/**
 * The stored views after `id` was dragged to `range`, from the views as they were when the drag began. Only that view
 * is rewritten: the others are placed around it, and return to their own places when there is room again. `move` keeps
 * the stored hold, which the video may be showing shortened, and `end` keeps the stored arrival. The one exception:
 * a view that would overtake a later one (which the video shows pushed back, or not at all) takes that one along, just
 * behind it, so that the order on screen stays.
 */
export function retimeCameraView(
  views: readonly FlyoverCameraView[],
  id: string,
  { startMs, endMs }: TimeRange,
  travel: TimeRange,
  mode: ViewDragMode,
): readonly FlyoverCameraView[] {
  const origin = placeCameraViews(views, travel).placed.find(view => view.id === id)
  if (!origin || (Math.abs(origin.startMs - startMs) < 1 && Math.abs(origin.endMs - endMs) < 1)) {
    return views
  }
  const ordered = [...views].sort((a, b) => a.arrivalShare - b.arrivalShare)
  const later = ordered.slice(ordered.findIndex(view => view.id === id) + 1).map(view => view.id)
  const arrivalShare = mode === 'end' ? ordered.find(view => view.id === id)!.arrivalShare : viewShareAt(startMs, travel)

  return views.map((view) => {
    if (view.id === id) {
      return {
        ...view,
        arrivalShare,
        holdMs: mode === 'move' ? view.holdMs : endMs - startMs,
      }
    }
    const rank = later.indexOf(view.id)
    return rank >= 0 && view.arrivalShare <= arrivalShare
      ? {
        ...view,
        arrivalShare: arrivalShare + ((rank + 1) * ORDER_STEP_SHARE),
      }
      : view
  })
}

/** Keeps every view at the same place of the route when the way the travel is paced changes. */
export function repaceCameraViews(
  views: readonly FlyoverCameraView[],
  data: ShareRenderData,
  from: FlyoverTravelPacing,
  to: FlyoverTravelPacing,
): readonly FlyoverCameraView[] {
  const before = createTravelPacing(data, resolveTrailTravelPacing(from, data))
  const after = createTravelPacing(data, resolveTrailTravelPacing(to, data))
  if (!views.length || before.mode === after.mode) {
    return views
  }
  return views.map(view => ({
    ...view,
    arrivalShare: after.tauAt(before.progressAt(view.arrivalShare)),
  }))
}
