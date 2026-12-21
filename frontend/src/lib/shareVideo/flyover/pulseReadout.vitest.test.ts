import { describe, expect, it } from 'vitest'
import { buildPulseReadout, hasHeartRate } from './pulseReadout'
import type { ShareLabels, ShareRenderData } from '../../shareImage/types'
import type { ActivitySample } from '../activitySeries'

const labels = {
  avgHeartRate: 'Avg HR',
  avgPace: 'Avg pace',
  pace: 'Pace',
  heartRate: 'HR',
} as ShareLabels

const data = {
  stats: {
    avgHeartRate: 138,
    avgPaceSecPerKm: 750 
  },
  timeline: [{ heartRate: 120 }, { heartRate: null }],
} as unknown as ShareRenderData

const sample = {
  heartRate: 165.4,
  paceSecPerKm: 630 
} as ActivitySample

describe('hasHeartRate', () => {
  it('is true when the timeline or the stats have heart rate', () => {
    expect(hasHeartRate(data)).toBe(true)
    expect(hasHeartRate({
      stats: { avgHeartRate: 130 },
      timeline: [] 
    } as unknown as ShareRenderData)).toBe(true)
  })

  it('is false when nothing was recorded', () => {
    expect(hasHeartRate({
      stats: { avgHeartRate: null },
      timeline: [{ heartRate: null }] 
    } as unknown as ShareRenderData)).toBe(false)
    expect(hasHeartRate({ stats: { avgHeartRate: null } } as unknown as ShareRenderData)).toBe(false)
  })
})

describe('buildPulseReadout', () => {
  it('shows the live rate with its zone and the average as caption while flying', () => {
    const readout = buildPulseReadout(data, labels, sample, false, true)
    expect(readout).toMatchObject({
      value: '165',
      unit: 'bpm',
      zone: 2,
      caption: {
        label: 'Avg HR',
        value: '138' 
      } 
    })
  })

  it('shows the average once the route is flown', () => {
    const readout = buildPulseReadout(data, labels, sample, true, true)
    expect(readout.value).toBe('138')
    expect(readout.caption.value).toBeNull()
  })

  it('falls back to the average before the first reading', () => {
    expect(buildPulseReadout(data, labels, null, false, true).value).toBe('138')
  })

  it('lights no zone while there is no reading at all (not Z1)', () => {
    const empty = { stats: { avgHeartRate: null } } as unknown as ShareRenderData
    expect(buildPulseReadout(empty, labels, null, false, true).zone).toBeNull()
    expect(buildPulseReadout(empty, labels, {
      ...sample,
      heartRate: null 
    }, true, true).zone).toBeNull()
  })

  it('shows the pace without a zone when there is no heart rate', () => {
    const live = buildPulseReadout(data, labels, sample, false, false)
    expect(live).toMatchObject({
      value: '10:30',
      unit: '/km',
      zone: null,
      caption: { label: 'Pace' } 
    })
    expect(buildPulseReadout(data, labels, sample, true, false)).toMatchObject({
      value: '12:30',
      caption: { label: 'Avg pace' } 
    })
  })

  it('shows -- without a unit when nothing is known', () => {
    const empty = { stats: { avgHeartRate: null } } as unknown as ShareRenderData
    expect(buildPulseReadout(empty, labels, null, false, true)).toMatchObject({
      value: '--',
      unit: '',
      zone: null,
      heartView: true,
    })
  })
})

describe('buildPulseReadout zones with heart-rate settings', () => {
  it('uses the activity settings to find the zone', () => {
    const custom = {
      ...data,
      heartRateSettings: {
        restingHeartRate: 50,
        maxHeartRate: 180 
      } 
    } as ShareRenderData
    // 138 bpm is Z1 with the defaults (Z2 starts at 144) and Z2 with rest 50 / max 180 (Z2 starts at 128).
    expect(buildPulseReadout(data, labels, { heartRate: 138 } as ActivitySample, false, true).zone).toBe(0)
    expect(buildPulseReadout(custom, labels, { heartRate: 138 } as ActivitySample, false, true).zone).toBe(1)
  })
})
