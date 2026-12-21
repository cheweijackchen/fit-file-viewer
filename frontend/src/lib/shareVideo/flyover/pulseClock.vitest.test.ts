import { describe, expect, it } from 'vitest'
import { travelProgress } from './flyoverCamera'
import { createOverlaySampler } from './flyoverOverlayKit'
import { createPulseBeatClock } from './pulseClock'
import type { ShareRenderData } from '../../shareImage/types'

const COUNT = 101
const DURATION_MS = 30000

// Heart rate climbs linearly with the route: 100 bpm at the start, 200 at the end.
const data = {
  stats: {
    distanceKm: 10,
    ascentM: 100,
    durationSec: 6000,
    maxElevationM: 1000,
    avgHeartRate: 150,
    avgPaceSecPerKm: 600,
    avgSpeedKmh: 6,
    activityName: 'Hike',
  },
  trackPoints: Array.from({ length: COUNT }, (_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 
  })),
  timeline: Array.from({ length: COUNT }, (_, i) => ({
    elapsedSec: i * 60,
    distanceKm: i / 10,
    heartRate: 100 + i,
    altitudeM: 1000 
  })),
  elevationSamples: [],
} as unknown as ShareRenderData

describe('createPulseBeatClock', () => {
  const sampler = createOverlaySampler(data, DURATION_MS)
  const clock = createPulseBeatClock(data, sampler, DURATION_MS)
  const { introEnd, travelEnd } = sampler.segments

  it('keeps the rate of the readout at each video moment, following the camera speed ramps', () => {
    for (const share of [0.03, 0.1, 0.5, 0.9, 0.97]) {
      const tMs = introEnd + (share * (travelEnd - introEnd))
      const shown = sampler.sampleAt(travelProgress(share))?.heartRate ?? 0
      expect(clock.bpmAt(tMs)).toBeCloseTo(shown, 0)
    }
  })

  it('differs from a linear share of the travel time near the start (the camera is still accelerating)', () => {
    const tMs = introEnd + (0.05 * (travelEnd - introEnd))
    const linear = 100 + (0.05 * 100)
    expect(Math.abs(clock.bpmAt(tMs) - linear)).toBeGreaterThan(1)
  })
})
