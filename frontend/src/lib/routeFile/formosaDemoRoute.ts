import { DEFAULT_MAX_HEART_RATE, DEFAULT_RESTING_HEART_RATE } from '@/constants/heartRate'
import type { TrailRoute } from './buildRoute'

/**
 * The demo route users can load: a real recording of a 40 km trail run, reduced to position, timer seconds,
 * distance, altitude and heart rate, with the rest stops slightly shortened.
 * `formosaTrail40k.json` is loaded on demand to stay out of the main bundle.
 * Track rows: [lat, lng, elapsedSec, distanceKm, altitudeM, heartRate]; elevation rows: [distanceKm, elevationM].
 */
export async function loadFormosaDemoRoute(name: string): Promise<TrailRoute> {
  const { default: { stats, track, elevation } } = await import('./formosaTrail40k.json')
  return {
    name,
    data: {
      stats: {
        ...stats,
        activityName: name
      },
      heartRateSettings: {
        restingHeartRate: DEFAULT_RESTING_HEART_RATE,
        maxHeartRate: DEFAULT_MAX_HEART_RATE,
      },
      trackPoints: track.map(([lat, lng]) => ({
        lat,
        lng
      })),
      timeline: track.map(([, , elapsedSec, distanceKm, altitudeM, heartRate]) => ({
        elapsedSec,
        distanceKm,
        altitudeM,
        heartRate,
      })),
      elevationSamples: elevation.map(([distanceKm, elevationM]) => ({
        distanceKm,
        elevationM
      })),
    },
  }
}
