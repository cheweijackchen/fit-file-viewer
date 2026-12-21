import { describe, expect, it } from 'vitest'
import { resolveHudReadings } from './hudState'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'

const LABELS: ShareLabels = {
  distance: 'Distance',
  ascent: 'Ascent',
  time: 'Time',
  avgPace: 'Avg pace',
  avgSpeed: 'Avg speed',
  avgHeartRate: 'Avg HR',
  maxElevation: 'Max',
  pace: 'Pace',
  speed: 'Speed',
  heartRate: 'HR',
}

function makeData(avgHeartRate: number | null): ShareRenderData {
  return {
    stats: {
      distanceKm: 4,
      ascentM: 300,
      durationSec: 36000,
      maxElevationM: 1250,
      avgHeartRate,
      avgPaceSecPerKm: 600,
      avgSpeedKmh: 6,
      activityName: 'Hike',
    },
    trackPoints: [],
    elevationSamples: [
      {
        distanceKm: 0,
        elevationM: 1000 
      },
      {
        distanceKm: 1,
        elevationM: 1100 
      },
      {
        distanceKm: 2,
        elevationM: 1050 
      },
      {
        distanceKm: 4,
        elevationM: 1250 
      },
    ],
  }
}

const SAMPLE: ActivitySample = {
  elapsedSec: 3725,
  distanceKm: 1.5,
  ascentM: 120,
  maxElevationM: 1100,
  paceSecPerKm: 2148,
  speedKmh: 1.7,
  altitudeM: 1080,
  heartRate: 142,
}

describe('resolveHudReadings with a timeline', () => {
  it('shows time, pace and heart rate from the sample', () => {
    const readings = resolveHudReadings(makeData(120), LABELS, 0.4, SAMPLE)
    expect(readings.altitudeM).toBe(1080)
    expect(readings.distanceKm).toBe(1.5)
    expect(readings.ascentM).toBe(120)
    expect(readings.cells.map(c => [c.label, c.value, c.unit])).toEqual([
      ['Time', '1:02:05', ''],
      ['Pace', '35:48', '/km'],
      ['HR', '142', 'bpm'],
    ])
  })

  it('swaps the heart rate for the speed when the activity has none', () => {
    const cells = resolveHudReadings(makeData(null), LABELS, 0.4, SAMPLE).cells
    expect(cells[2]).toMatchObject({
      label: 'Speed',
      value: '01.7',
      unit: 'km/h' 
    })
  })

  it('shows -- before the first heart rate reading', () => {
    const cells = resolveHudReadings(makeData(120), LABELS, 0, {
      ...SAMPLE,
      heartRate: null 
    }).cells
    expect(cells[2].value).toBe('--')
  })
})

describe('resolveHudReadings without a timeline', () => {
  it('interpolates altitude and distance from the profile and totals', () => {
    const readings = resolveHudReadings(makeData(null), LABELS, 0.25, null)
    expect(readings.altitudeM).toBe(1100)
    expect(readings.distanceKm).toBe(1)
    expect(readings.ascentM).toBe(100)
  })

  it('shows only what it can know: distance and ascent', () => {
    const readings = resolveHudReadings(makeData(null), LABELS, 0.5, null)
    expect(readings.cells.map(c => [c.label, c.value, c.unit])).toEqual([
      ['Distance', '2.00', 'km'],
      ['Ascent', '100', 'm'],
    ])
  })

  it('has no altitude or ascent without a profile', () => {
    const data = {
      ...makeData(null),
      elevationSamples: [] 
    }
    const readings = resolveHudReadings(data, LABELS, 0.5, null)
    expect(readings.altitudeM).toBeNull()
    expect(readings.ascentM).toBeNull()
    expect(readings.cells.map(c => c.label)).toEqual(['Distance'])
  })

  it('scales the climb to the official ascent when the raw profile is noisy', () => {
    const noisy = {
      ...makeData(null),
      stats: {
        ...makeData(null).stats,
        ascentM: 600 
      },
      elevationSamples: [1000, 1040, 1000, 1045, 1000, 1050, 1100, 1050, 1100, 1085].map((elevationM, i) => ({
        distanceKm: i * (4 / 9),
        elevationM 
      })),
    }
    const end = resolveHudReadings(noisy, LABELS, 1, null).ascentM
    expect(end).toBeCloseTo(600, 5)
    const half = resolveHudReadings(noisy, LABELS, 0.5, null).ascentM ?? 0
    expect(half).toBeGreaterThan(0)
    expect(half).toBeLessThan(600)
  })

  it('spreads the official climb over the distance when the raw profile is flat', () => {
    const flat = {
      ...makeData(null),
      elevationSamples: [0, 1, 2].map(i => ({
        distanceKm: i,
        elevationM: 1000 
      })),
    }
    expect(resolveHudReadings(flat, LABELS, 0.5, null).ascentM).toBeCloseTo(150)
  })

  it('ends on the totals at progress 1', () => {
    const readings = resolveHudReadings(makeData(null), LABELS, 1, null)
    expect(readings.distanceKm).toBe(4)
    expect(readings.altitudeM).toBe(1250)
    expect(readings.ascentM).toBe(300)
  })
})
