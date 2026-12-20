export interface PathPoint {
  x: number;
  y: number;
}

export interface PathProgress {
  totalLength: number;
  pointAt: (fraction: number) => PathPoint;
  /** Segment the marker is on: between points `index` and `index + 1`, `local` (0..1) of the way along it. */
  segmentAt: (fraction: number) => PathSegmentPosition;
  /** Points from the start up to (and ending exactly at) pointAt(fraction). */
  partialPath: (fraction: number) => PathPoint[];
}

export interface PathSegmentPosition {
  index: number;
  local: number;
}

interface Located extends PathSegmentPosition {
  /** Index of the segment start; the point lies on segment [index, index + 1]. */
  point: PathPoint;
}

export function createPathProgress(points: readonly PathPoint[]): PathProgress {
  const cumulative: number[] = [0]
  for (let i = 1; i < points.length; i++) {
    cumulative.push(cumulative[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y))
  }
  const totalLength = cumulative[cumulative.length - 1] ?? 0

  function locate(fraction: number): Located | null {
    if (points.length === 0) {
      return null
    }
    if (points.length === 1 || totalLength === 0) {
      return {
        index: 0,
        local: 0,
        point: { ...points[0] }
      }
    }
    const target = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0)) * totalLength
    if (target >= totalLength) {
      return {
        index: points.length - 2,
        local: 1,
        point: { ...points[points.length - 1] }
      }
    }
    // Last index whose cumulative length <= target (binary search).
    let lo = 0
    let hi = cumulative.length - 1
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (cumulative[mid] <= target) {
        lo = mid
      } else {
        hi = mid - 1
      }
    }
    const segmentLength = cumulative[lo + 1] - cumulative[lo]
    const local = segmentLength > 0 ? (target - cumulative[lo]) / segmentLength : 0
    return {
      index: lo,
      local,
      point: {
        x: points[lo].x + ((points[lo + 1].x - points[lo].x) * local),
        y: points[lo].y + ((points[lo + 1].y - points[lo].y) * local),
      },
    }
  }

  return {
    totalLength,
    pointAt(fraction) {
      return locate(fraction)?.point ?? {
        x: 0,
        y: 0
      }
    },
    segmentAt(fraction) {
      const located = locate(fraction)
      return located ? {
        index: located.index,
        local: located.local
      } : {
        index: 0,
        local: 0
      }
    },
    partialPath(fraction) {
      const located = locate(fraction)
      if (!located) {
        return []
      }
      if (points.length === 1 || totalLength === 0) {
        return [located.point]
      }
      const head = points.slice(0, located.index + 1).map(p => ({ ...p }))
      return [...head, located.point]
    },
  }
}
