import { calculateDistance } from '@/lib/geoUtils'
import type { ParsedRecord } from '@/model/fitParser'
import { buildTrailRoute, type TrailRoute } from './buildRoute'

/**
 * TEST FIXTURE: the demo route users load is `formosaDemoRoute.ts`; this one stays because tests need a small
 * synchronous route. ILLUSTRATIVE ONLY: a hand-drawn line from roughly the Hehuan North Peak trailhead to the summit (the summit
 * matches `constants/peaks.ts`). It is not a recorded or surveyed track; do not use it for navigation.
 * [lat, lng, altitude in meters]
 */
const WAYPOINTS: readonly (readonly [number, number, number])[] = [
  [24.1702, 121.2872, 3000],
  [24.1714, 121.2866, 3065],
  [24.1721, 121.2851, 3120],
  [24.1735, 121.2849, 3180],
  [24.1746, 121.2836, 3235],
  [24.1761, 121.2838, 3270],
  [24.1774, 121.2826, 3320],
  [24.1789, 121.2828, 3345],
  [24.1800, 121.2818, 3385],
  [24.1814, 121.2813, 3422],
]
const POINTS_PER_SEGMENT = 20
const START_TIME_MS = Date.UTC(2025, 0, 1, 0, 0, 0)
const SPEED_KMH = 1.6
const METERS_PER_KM = 1000
const MS_PER_HOUR = 3_600_000

export function createDemoTrailRoute(name: string): TrailRoute {
  const points = WAYPOINTS.slice(1).flatMap((to, segment) => {
    const from = WAYPOINTS[segment]
    return Array.from({ length: POINTS_PER_SEGMENT }, (_, i) => {
      const f = (i + 1) / POINTS_PER_SEGMENT
      return [0, 1, 2].map(axis => from[axis] + ((to[axis] - from[axis]) * f))
    })
  })
  const all = [[...WAYPOINTS[0]], ...points]

  let distanceKm = 0
  let ascentKm = 0
  const records: ParsedRecord[] = all.map(([lat, lng, altitudeM], i) => {
    if (i > 0) {
      const [prevLat, prevLng, prevAltitudeM] = all[i - 1]
      distanceKm += calculateDistance(prevLat, prevLng, lat, lng)
      ascentKm += Math.max(0, altitudeM - prevAltitudeM) / METERS_PER_KM
    }
    return {
      timestamp: new Date(START_TIME_MS + ((distanceKm / SPEED_KMH) * MS_PER_HOUR)),
      position_lat: lat,
      position_long: lng,
      distance: distanceKm,
      altitude: altitudeM / METERS_PER_KM,
      enhanced_altitude: altitudeM / METERS_PER_KM,
    }
  })

  return buildTrailRoute({
    records,
    sessions: [{
      total_distance: distanceKm,
      total_ascent: ascentKm,
      total_timer_time: (distanceKm / SPEED_KMH) * 3600,
    }],
  }, name, name)
}
