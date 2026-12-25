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
  if (mode === 'start') {
    return {
      startMs: clamp(snap(startMs + deltaMs), Math.max(bounds.startMs, endMs - CAMERA_VIEW_HOLD_MS.max), endMs - CAMERA_VIEW_HOLD_MS.min),
      endMs,
    }
  }
  if (mode === 'end') {
    return {
      startMs,
      endMs: clamp(snap(endMs + deltaMs), startMs + CAMERA_VIEW_HOLD_MS.min, Math.min(bounds.endMs, startMs + CAMERA_VIEW_HOLD_MS.max)),
    }
  }
  const length = endMs - startMs
  const moved = clamp(snap(startMs + deltaMs), bounds.startMs, Math.max(bounds.startMs, bounds.endMs - length))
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

/**
 * The stored views after `id` was given a new place on the timeline. Only that view is rewritten, except where the
 * change would shift a neighbor the video had pushed aside, and a view that does not fit, which stays behind.
 */
export function retimeCameraView(
  views: readonly FlyoverCameraView[],
  id: string,
  { startMs, endMs }: TimeRange,
  travel: TimeRange,
): FlyoverCameraView[] {
  const before = placeCameraViews(views, travel)
  const arrivalShare = viewShareAt(startMs, travel)
  const waiting = new Set(before.unplaced.map(view => view.id))
  const next = views.map((view) => {
    if (view.id === id) {
      return {
        ...view,
        arrivalShare,
        holdMs: endMs - startMs,
      }
    }
    // A view without room must not overtake the one being moved, or it would take its place.
    return waiting.has(view.id) && view.arrivalShare <= arrivalShare
      ? {
        ...view,
        arrivalShare: arrivalShare + 1e-6,
      }
      : view
  })
  const after = new Map(placeCameraViews(next, travel).placed.map(view => [view.id, view.startMs]))
  const shifted = new Map(before.placed
    .filter(view => view.id !== id && Math.abs((after.get(view.id) ?? -1) - view.startMs) > 1)
    .map(view => [view.id, viewShareAt(view.startMs, travel)]))
  return next.map(view => (shifted.has(view.id)
    ? {
      ...view,
      arrivalShare: shifted.get(view.id)!,
    }
    : view))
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
