import type { ElevationSampler } from './demSampler'
import { createLocalFrame, toLocal } from './geo'
import type { FlyoverCameraPose } from './mapCamera'

/**
 * Where the map labels go. Everything is a pure function of the camera and in video units (1080 x 1920 frame), so the
 * preview and the export show the same labels. Which labels show is decided for the whole video at once (`planLabels`),
 * so none blinks as the camera moves.
 */
const DEG = Math.PI / 180

/** Time between two decisions about which labels show. */
export const PLAN_STEP_MS = 100
export const FADE_MS = 300
/** A label that would show for less than this is left out. */
const MIN_SHOWN_MS = 800
/** A label that went away stays away at least this long. */
const COOLDOWN_MS = 1000
const MAX_SHOWN = 14
/** Kept between labels. */
const GAP = 12
/** Kept between a label and the frame edges. */
const EDGE = 16

/** Line of sight: points checked, how far short of the label they stop, and how much ground may rise into it. */
const SIGHT_STEPS = 48
const SIGHT_END_M = 150
const SIGHT_CLEARANCE_M = 8
/** The sight line ends this far above the labelled ground. */
const SIGHT_LIFT_M = 25

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A label to place: its box relative to the point it names. */
export interface LabelItem {
  lng: number;
  lat: number;
  /** Ground height as the map draws it. */
  altM: number;
  width: number;
  height: number;
  /** The one place its box may end (see `offsetsFor`); absent = on, above or below the point. */
  offset?: number;
  /** Takes only the room the other labels leave, even once shown. */
  minor?: boolean;
}

export interface LabelView {
  /** Null = no camera for this moment. */
  pose: FlyoverCameraPose;
  /** Focal length in video units. */
  focal: number;
  /** The point of the picture the camera looks through. */
  center: { x: number; y: number; };
  /** Labels must lie inside. */
  bounds: Rect;
  /** Areas no label may touch (the moving point, the credits). */
  reserved: Rect[];
  /** Null = nothing can hide a label. */
  terrain: ElevationSampler | null;
}

/** Screen position of a point; null behind the camera. Matches MapLibre's pinhole camera. */
export function projectPoint(view: Pick<LabelView, 'pose' | 'focal' | 'center'>, lng: number, lat: number, altM: number): { x: number; y: number; } | null {
  const { pose, focal, center } = view
  const { x: east, y: north } = toLocal(lat, lng, createLocalFrame(pose.lat, pose.lng))
  const up = altM - pose.altitudeM
  const bearing = pose.bearingDeg * DEG
  const pitch = pose.pitchDeg * DEG
  const along = (east * Math.sin(bearing)) + (north * Math.cos(bearing))
  const depth = (along * Math.sin(pitch)) - (up * Math.cos(pitch))
  if (depth <= 1) {
    return null
  }
  const right = (east * Math.cos(bearing)) - (north * Math.sin(bearing))
  const rise = (along * Math.cos(pitch)) + (up * Math.sin(pitch))
  return {
    x: center.x + ((focal * right) / depth),
    y: center.y - ((focal * rise) / depth),
  }
}

/** false when the terrain stands between the camera and the point. */
export function isInSight(pose: FlyoverCameraPose, item: Pick<LabelItem, 'lng' | 'lat' | 'altM'>, terrain: ElevationSampler): boolean {
  const { x, y } = toLocal(item.lat, item.lng, createLocalFrame(pose.lat, pose.lng))
  const length = Math.hypot(x, y)
  const end = length > SIGHT_END_M ? 1 - (SIGHT_END_M / length) : 0
  const targetAltM = item.altM + SIGHT_LIFT_M
  for (let i = 1; i <= SIGHT_STEPS; i++) {
    const t = (i / SIGHT_STEPS) * end
    const ground = terrain(pose.lng + ((item.lng - pose.lng) * t), pose.lat + ((item.lat - pose.lat) * t))
    if (ground !== null && ground > pose.altitudeM + ((targetAltM - pose.altitudeM) * t) + SIGHT_CLEARANCE_M) {
      return false
    }
  }
  return true
}

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap
}

/** How far a label raised over its point (to clear the moving point) goes, and how far one hung below it. */
const RAISE = 80
const DROP = 60
const LEADER_HALF = 4

/**
 * Where a label's box can end, relative to its point: right on it, raised above it, or hung below it (for a point at
 * the top edge of the frame). Tried in this order.
 */
function offsetsFor({ height, offset }: LabelItem): number[] {
  return offset !== undefined ? [offset] : [0, -RAISE, DROP + height]
}

export interface PlacedLabel {
  index: number;
  x: number;
  y: number;
  /** Bottom of the label's box relative to the point; 0 = the label sits on it. */
  offset: number;
}

/**
 * The labels that fit, taken in order of `items` (most important first) after those in `keep`, which is what stops
 * two labels from taking turns. A kept label stays at its offset.
 */
export function placeLabels(items: readonly LabelItem[], view: LabelView, keep: ReadonlyMap<number, number> = new Map(), blocked: ReadonlySet<number> = new Set()): PlacedLabel[] {
  const taken: Rect[] = []
  const placed: PlacedLabel[] = []
  const rank = (i: number) => (items[i].minor ? 2 : 0) + (keep.has(i) ? 0 : 1)
  // A stable sort: kept labels keep their order, new ones the order of `items`.
  const order = [...keep.keys(), ...items.map((_, i) => i).filter(i => !keep.has(i))].sort((a, b) => rank(a) - rank(b))
  for (const index of order) {
    if (placed.length >= MAX_SHOWN) {
      break
    }
    const item = items[index]
    const point = blocked.has(index) ? null : projectPoint(view, item.lng, item.lat, item.altM)
    if (!point) {
      continue
    }
    const { bounds } = view
    const fits = (offset: number) => {
      const box = {
        left: point.x - (item.width / 2),
        right: point.x + (item.width / 2),
        top: point.y + offset - item.height,
        bottom: point.y + offset,
      }
      const inside = box.left >= bounds.left + EDGE && box.right <= bounds.right - EDGE && box.top >= bounds.top + EDGE && box.bottom <= bounds.bottom - EDGE
      // The line from the point to a raised or hung label: no other label may cross it.
      const leader = offset < 0 || offset > item.height
        ? {
          left: point.x - LEADER_HALF,
          right: point.x + LEADER_HALF,
          top: offset < 0 ? box.bottom : point.y,
          bottom: offset < 0 ? point.y : box.top,
        }
        : null
      const free = !view.reserved.some(other => overlaps(box, other, GAP))
        && !taken.some(other => overlaps(box, other, GAP) || (leader && overlaps(leader, other, 0)))
      return inside && free
        ? {
          box,
          leader,
        }
        : null
    }
    /** Moving a label only gets it past the moving point or the frame edge, not out of another label's way. */
    const onTaken = (offset: number) => taken.some(other => overlaps({
      left: point.x - (item.width / 2),
      right: point.x + (item.width / 2),
      top: point.y + offset - item.height,
      bottom: point.y + offset,
    }, other, GAP))
    const kept = keep.get(index)
    let chosen: { box: Rect; leader: Rect | null; offset: number; } | null = null
    const [first, ...others] = offsetsFor(item)
    const offsets = kept !== undefined ? [kept] : [first, ...(onTaken(first) ? [] : others)]
    for (const offset of offsets) {
      const fit = fits(offset)
      if (fit) {
        chosen = {
          ...fit,
          offset,
        }
        break
      }
    }
    if (!chosen || (view.terrain && !isInSight(view.pose, item, view.terrain))) {
      continue
    }
    taken.push(chosen.box, ...(chosen.leader ? [chosen.leader] : []))
    placed.push({
      index,
      x: point.x,
      y: point.y,
      offset: chosen.offset,
    })
  }
  return placed
}

export interface LabelRun {
  startMs: number;
  endMs: number;
  offset: number;
}

/** When each of `items` shows during a video of `durationMs`. */
export function planLabels(items: readonly LabelItem[], viewAt: (tMs: number) => LabelView, durationMs: number): LabelRun[][] {
  const runs: LabelRun[][] = items.map(() => [])
  let shown = new Map<number, number>()
  const hiddenAt = new Map<number, number>()
  const steps = Math.ceil(durationMs / PLAN_STEP_MS)
  for (let step = 0; step <= steps; step++) {
    const tMs = Math.min(durationMs, step * PLAN_STEP_MS)
    const blocked = new Set([...hiddenAt].filter(([, at]) => tMs - at < COOLDOWN_MS).map(([index]) => index))
    const next = new Map(placeLabels(items, viewAt(tMs), shown, blocked).map(p => [p.index, p.offset]))
    for (const [index, offset] of next) {
      if (shown.has(index)) {
        runs[index][runs[index].length - 1].endMs = tMs
      } else {
        runs[index].push({
          startMs: tMs,
          endMs: tMs,
          offset,
        })
      }
    }
    for (const index of shown.keys()) {
      if (!next.has(index)) {
        hiddenAt.set(index, tMs)
      }
    }
    shown = next
  }
  return runs.map(list => list.filter(run => run.endMs - run.startMs >= MIN_SHOWN_MS || (run.startMs === 0 && run.endMs === durationMs)))
}

export function runAt(runs: readonly LabelRun[], tMs: number): LabelRun | undefined {
  return runs.find(r => tMs >= r.startMs && tMs <= r.endMs)
}

/** 0..1: fades in and out inside the run, except at the very start and end of the video. */
export function runAlpha(runs: readonly LabelRun[], tMs: number, durationMs: number): number {
  const run = runAt(runs, tMs)
  if (!run) {
    return 0
  }
  const fadeIn = run.startMs === 0 ? 1 : (tMs - run.startMs) / FADE_MS
  const fadeOut = run.endMs === durationMs ? 1 : (run.endMs - tMs) / FADE_MS
  return Math.max(0, Math.min(1, fadeIn, fadeOut))
}
