import { createOverlaySampler, interpolateElevation } from './flyoverOverlayKit'
import type { ElevationSample, ShareRenderData } from '../../shareImage/types'

export interface RibbonReading {
  /** Distance walked at this point of the flight, km (clamped to the total). */
  walkedKm: number;
  /** Altitude to show: the activity's own reading when it has one, else the profile's. */
  elevationM: number | null;
  /** Elapsed activity time at this point: the activity's own reading, else progress × total time; null without a total. */
  elapsedSec: number | null;
}

/** Whole-route distance the profile is drawn over: the official total, else the end of the samples. */
export function ribbonTotalKm(data: ShareRenderData): number {
  const { distanceKm } = data.stats
  if (distanceKm > 0) {
    return distanceKm
  }
  const samples = data.elevationSamples
  return samples.length > 0 ? samples[samples.length - 1].distanceKm : 0
}

/** Reads walked distance, altitude and elapsed time at a route progress; falls back to progress × total without a timeline. */
export function createRibbonReader(data: ShareRenderData, durationMs: number) {
  const sampler = createOverlaySampler(data, durationMs)
  const totalKm = ribbonTotalKm(data)
  const samples: readonly ElevationSample[] = data.elevationSamples
  const { durationSec } = data.stats
  return {
    totalKm,
    /** Video time at which the walk ends and the outro starts. */
    travelEndMs: sampler.segments.travelEnd,
    readAt(progress: number): RibbonReading {
      const p = Math.min(1, Math.max(0, progress))
      const sample = sampler.sampleAt(p)
      const walkedKm = Math.min(totalKm, Math.max(0, sample ? sample.distanceKm : p * totalKm))
      return {
        walkedKm,
        elevationM: sample?.altitudeM ?? interpolateElevation(samples, walkedKm),
        elapsedSec: sample ? sample.elapsedSec : (durationSec > 0 ? p * durationSec : null),
      }
    },
  }
}
