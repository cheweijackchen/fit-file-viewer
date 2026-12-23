import { calculateDistance } from '@/lib/geoUtils'
import { resolveHeartRateSettings } from '@/lib/resolveHeartRateSettings'
import {
  extractElevationSamples,
  extractShareStats,
  extractTrackPoints,
  extractTrackTimeline,
} from '@/lib/shareImage/extract'
import type { GeoPoint, ShareRenderData } from '@/lib/shareImage/types'
import type { ParsedFit } from '@/model/fitParser'
import { TrailRouteError } from './routeError'

export interface TrailRoute {
  name: string;
  data: ShareRenderData;
}

/** A camera needs somewhere to go: at least two points that are not all in the same place. */
function hasTrack(points: readonly GeoPoint[]): boolean {
  return points.some(p => calculateDistance(points[0].lat, points[0].lng, p.lat, p.lng) > 0)
}

export function buildTrailRoute(fitData: ParsedFit, fileName: string, fallbackName = 'trail'): TrailRoute {
  const trackPoints = extractTrackPoints(fitData)
  if (!hasTrack(trackPoints)) {
    throw new TrailRouteError('no-track')
  }
  const stats = extractShareStats(fitData, fileName, fallbackName)
  const { restingHeartRate, maxHeartRate } = resolveHeartRateSettings(fitData)
  return {
    name: stats.activityName,
    data: {
      stats,
      heartRateSettings: {
        restingHeartRate,
        maxHeartRate,
      },
      trackPoints,
      timeline: extractTrackTimeline(fitData),
      elevationSamples: extractElevationSamples(fitData),
    },
  }
}
