import { describe, expect, it } from 'vitest'
import { createOverlaySampler } from './flyoverOverlayKit'
import { computeFlyoverSegments } from './flyoverTimeline'
import { createHudReadings } from './hudState'
import { makeOverlayTestData, OVERLAY_TEST_OPTIONS } from './overlayTestContext'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'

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

const DURATION_MS = 30000
const OPTIONS: ShareVideoOptions = {
  ...OVERLAY_TEST_OPTIONS,
  labels: LABELS,
}

function readingsAt(data: ShareRenderData, progress: number, tMs = 0, options = OPTIONS) {
  const sampler = createOverlaySampler(data, options.durationMs, options)
  return createHudReadings(data, options, sampler)(tMs, progress)
}

/** `[label, value, unit, alpha]` of every layer of every cell. */
function cellsOf(readings: ReturnType<typeof readingsAt>) {
  return readings.cells.map(layers => layers.map(({ item, alpha }) => [item.label, item.value, item.unit ?? '', alpha]))
}

describe('createHudReadings with a timeline', () => {
  const data = makeOverlayTestData({
    timeline: true,
    heartRate: true,
  })
  const segments = computeFlyoverSegments(DURATION_MS)
  const midTravel = (segments.introEnd + segments.travelEnd) / 2

  it('shows the live time, pace and heart rate while travelling', () => {
    const readings = readingsAt(data, 0.5, midTravel)
    expect(readings.distanceKm).toBeCloseTo(2)
    expect(cellsOf(readings).map(layers => layers.map(([label]) => label))).toEqual([['Time'], ['Pace'], ['HR']])
    // Pacing lands a fraction of a second short of the halfway point.
    expect(cellsOf(readings)[0][0][1]).toMatch(/^0:(19:59|20:00)$/)
    expect(cellsOf(readings)[2][0]).toEqual(['HR', '140', 'bpm', 1])
  })

  it('shows the values of the first sample, not --, during the intro', () => {
    expect(cellsOf(readingsAt(data, 0, 0))[2]).toEqual([['HR', '110', 'bpm', 1]])
  })

  it('ends on the averages', () => {
    expect(cellsOf(readingsAt(data, 1, segments.holdEnd))).toEqual([
      [['Time', '0:40:00', '', 1]],
      [['Avg pace', '10:00', '/km', 1]],
      [['Avg HR', '138', 'bpm', 1]],
    ])
  })

  it('shows the average speed at the end when the activity has no heart rate', () => {
    const noHeartRate = makeOverlayTestData({
      timeline: true,
      heartRate: false,
    })
    expect(cellsOf(readingsAt(noHeartRate, 0.5, midTravel))[2][0][0]).toBe('Speed')
    expect(cellsOf(readingsAt(noHeartRate, 1, segments.holdEnd))[2]).toEqual([['Avg speed', '06.0', 'km/h', 1]])
  })

  it('cross-fades from the live value to the average during the outro', () => {
    const at = (share: number) => cellsOf(readingsAt(data, 1, segments.travelEnd + ((segments.outroEnd - segments.travelEnd) * share)))
    expect(at(0.25)[2]).toEqual([['HR', '170', 'bpm', expect.closeTo(0.5)]])
    expect(at(0.75)[2]).toEqual([['Avg HR', '138', 'bpm', expect.closeTo(0.5)]])
  })

  it('ends on the averages without an outro, flat view or hold', () => {
    const options = {
      ...OPTIONS,
      flyoverParts: {
        outro: 0,
        flat: 0,
        hold: 0,
      },
    }
    expect(cellsOf(readingsAt(data, 1, DURATION_MS, options)).map(layers => layers.map(([label]) => label)))
      .toEqual([['Time'], ['Avg pace'], ['Avg HR']])
  })

  it('keeps the clock running until the point arrives when the averages come in early', () => {
    const options = {
      ...OPTIONS,
      flyoverParts: {
        outro: 0,
        flat: 0,
        hold: 0,
      },
    }
    const { closing, progressAt } = createOverlaySampler(data, DURATION_MS, options)
    const clockAt = (tMs: number) => cellsOf(readingsAt(data, progressAt(tMs), tMs, options))[0][0][1]
    expect(clockAt(closing.startMs)).toMatch(/^0:3\d:\d\d$/)
    expect(clockAt(closing.startMs)).not.toBe(clockAt(closing.endMs))
    expect(clockAt(DURATION_MS)).toBe('0:40:00')
  })
})

describe('createHudReadings without a timeline', () => {
  it('interpolates altitude and distance from the profile and totals', () => {
    const readings = readingsAt(makeData(null), 0.25)
    expect(readings.altitudeM).toBe(1100)
    expect(readings.distanceKm).toBe(1)
    expect(readings.ascentM).toBe(100)
  })

  it('shows only what it can know: distance and ascent', () => {
    const readings = readingsAt(makeData(null), 0.5)
    expect(cellsOf(readings)).toEqual([
      [['Distance', '2.00', 'km', 1]],
      [['Ascent', '100', 'm', 1]],
    ])
  })

  it('has no altitude or ascent without a profile', () => {
    const data = {
      ...makeData(null),
      elevationSamples: [] 
    }
    const readings = readingsAt(data, 0.5)
    expect(readings.altitudeM).toBeNull()
    expect(readings.ascentM).toBeNull()
    expect(cellsOf(readings)).toEqual([[['Distance', '2.00', 'km', 1]]])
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
    const end = readingsAt(noisy, 1).ascentM
    expect(end).toBeCloseTo(600, 5)
    const half = readingsAt(noisy, 0.5).ascentM ?? 0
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
    expect(readingsAt(flat, 0.5).ascentM).toBeCloseTo(150)
  })

  it('ends on the totals at progress 1', () => {
    const readings = readingsAt(makeData(null), 1)
    expect(readings.distanceKm).toBe(4)
    expect(readings.altitudeM).toBe(1250)
    expect(readings.ascentM).toBe(300)
  })
})
