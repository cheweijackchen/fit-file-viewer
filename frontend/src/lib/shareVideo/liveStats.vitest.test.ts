import { describe, expect, it } from 'vitest'
import { createActivitySeries } from './activitySeries'
import { createLiveStats, type LiveStatInput } from './liveStats'
import type { ShareLabels, TrackTimelinePoint } from '../shareImage/types'

const labels: ShareLabels = {
  distance: 'DISTANCE',
  ascent: 'ASCENT',
  time: 'TIME',
  avgPace: 'AVG PACE',
  avgSpeed: 'AVG SPEED',
  avgHeartRate: 'AVG HR',
  maxElevation: 'MAX',
  pace: 'PACE',
  speed: 'SPEED',
  heartRate: 'HR',
}

const timeline: TrackTimelinePoint[] = Array.from({ length: 61 }, (_, i) => ({
  elapsedSec: i * 10,
  distanceKm: i * 0.03,
  heartRate: 120,
  altitudeM: 1000 + i,
}))

const series = createActivitySeries(timeline, {
  distanceKm: 1.8,
  durationSec: 600,
  ascentM: 60,
  maxElevationM: 1060,
})

const inputs: LiveStatInput[] = [
  {
    key: 'duration',
    item: {
      value: '0:10:00',
      label: 'TIME' 
    } 
  },
  {
    key: 'distance',
    item: {
      value: '1.80',
      unit: 'km',
      label: 'DISTANCE' 
    } 
  },
  {
    key: 'pace',
    item: {
      value: '05:33',
      unit: '/km',
      label: 'AVG PACE' 
    } 
  },
  {
    key: 'avgHeartRate',
    item: {
      value: '120',
      unit: 'bpm',
      label: 'AVG HR' 
    } 
  },
]

const mid = {
  started: true,
  finished: false,
  segment: {
    index: 30,
    local: 0 
  },
  swap: 0,
}

describe('createLiveStats', () => {
  it('follows the marker position while travelling', () => {
    const frame = createLiveStats(inputs, labels, series).frameAt(mid)
    expect(frame[0]).toEqual([{
      item: {
        value: '0:05:00',
        label: 'TIME' 
      },
      alpha: 1,
      fixedDigits: true,
    }])
    expect(frame[1][0].item.value).toBe('0.90')
    expect(frame[2][0].item).toMatchObject({
      value: '05:33',
      unit: '/km',
      label: 'PACE' 
    })
    expect(frame[3][0].item).toEqual({
      value: '120',
      unit: 'bpm',
      label: 'HR' 
    })
  })

  it('shows -- for pace and heart rate during the intro and starts the clock at zero', () => {
    const frame = createLiveStats(inputs, labels, series).frameAt({
      ...mid,
      started: false,
      segment: {
        index: 0,
        local: 0 
      } 
    })
    expect(frame[0][0].item.value).toBe('0:00:00')
    expect(frame[1][0].item.value).toBe('0.00')
    expect(frame[2][0].item).toMatchObject({
      value: '--',
      unit: undefined 
    })
    expect(frame[3][0].item).toMatchObject({
      value: '--',
      unit: undefined 
    })
  })

  it('shows -- for heart rate without heart rate data', () => {
    const noHr = createActivitySeries(timeline.map(p => ({
      ...p,
      heartRate: null 
    })), {
      distanceKm: 1.8,
      durationSec: 600,
      ascentM: 60,
      maxElevationM: 1060 
    })
    const frame = createLiveStats(inputs, labels, noHr).frameAt(mid)
    expect(frame[3][0].item.value).toBe('--')
  })

  it('cross-fades from the instant to the average value during the pop and then holds the final items', () => {
    const live = createLiveStats(inputs, labels, series)
    const end = {
      ...mid,
      finished: true,
      segment: {
        index: 59,
        local: 1 
      } 
    }
    const atPopStart = live.frameAt({
      ...end,
      swap: 0 
    })
    expect(atPopStart[2]).toHaveLength(1)
    expect(atPopStart[2][0].item.label).toBe('PACE')
    const quarter = live.frameAt({
      ...end,
      swap: 0.25 
    })
    expect(quarter[2]).toEqual([expect.objectContaining({
      alpha: 0.5,
      item: expect.objectContaining({ label: 'PACE' }) 
    })])
    const threeQuarters = live.frameAt({
      ...end,
      swap: 0.75 
    })
    expect(threeQuarters[2]).toEqual([expect.objectContaining({
      alpha: 0.5,
      item: inputs[2].item 
    })])
    // other stats are final when travel ends
    expect(atPopStart[0][0].item).toEqual(inputs[0].item)
    const hold = live.frameAt({
      ...end,
      swap: 1 
    })
    expect(hold).toEqual(inputs.map(({ item }) => [{
      item,
      alpha: 1 
    }]))
  })

  it('without a series every stat stays on its final item', () => {
    const live = createLiveStats(inputs, labels, null)
    expect(live.frameAt(mid)).toEqual(inputs.map(({ item }) => [{
      item,
      alpha: 1 
    }]))
    expect(live.reservations[0]).toEqual({
      value: '0:10:00',
      unit: '',
      label: 'TIME' 
    })
  })

  it('reserves the format upper bound for pace and speed, whatever the samples show', () => {
    const speedInputs: LiveStatInput[] = [...inputs, {
      key: 'speed',
      item: {
        value: '09.0',
        unit: 'km/h',
        label: 'AVG SPEED' 
      } 
    }]
    const reserved = createLiveStats(speedInputs, labels, series).reservations
    // the steady walk only ever shows 5:33 and 10.8, yet between samples a wider value is possible
    expect(reserved[2].value).toHaveLength(5)
    expect(reserved[2].unit).toBe('/km')
    expect(reserved[4].value).toHaveLength(4)
    expect(reserved[4]).toMatchObject({
      unit: 'km/h',
      label: 'AVG SPEED' 
    })
  })

  it('reserves the final text for the monotone stats (time, distance)', () => {
    const reserved = createLiveStats(inputs, labels, series).reservations
    expect(reserved[0].value).toBe('0:10:00')
    expect(reserved[1].value).toBe('1.80')
    expect(reserved[3].label).toBe('AVG HR')
  })
})
