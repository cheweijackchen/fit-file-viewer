import { describe, expect, it } from 'vitest'
import type { ParsedFit, ParsedRecord } from '@/model/fitParser'
import { extractTrackPoints, extractTrackTimeline } from './extract'

function record(i: number, extra: Partial<ParsedRecord> = {}): ParsedRecord {
  return {
    timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, i * 5)),
    position_lat: 24 + (i * 0.001),
    position_long: 121,
    distance: i * 0.02,
    heart_rate: 100 + i,
    enhanced_altitude: 1000 + i,
    ...extra,
  } as ParsedRecord
}

const fit = (records: ParsedRecord[]) => ({ records }) as unknown as ParsedFit

describe('extractTrackTimeline', () => {
  it('is index-aligned with the track points, including the downsampling', () => {
    const records = Array.from({ length: 100 }, (_, i) => record(i))
    const data = fit(records)
    const points = extractTrackPoints(data, 10)
    const timeline = extractTrackTimeline(data, 10)
    expect(timeline).toHaveLength(points.length)
    points.forEach((point, i) => {
      // the lat encodes the record index, so the same record must feed both
      const recordIndex = Math.round((point.lat - 24) / 0.001)
      expect(timeline[i].distanceKm).toBeCloseTo(recordIndex * 0.02, 9)
      expect(timeline[i].elapsedSec).toBeCloseTo(recordIndex * 5, 9)
    })
  })

  it('skips records without a valid coordinate and measures time between the remaining points', () => {
    const timeline = extractTrackTimeline(fit([
      record(0, { position_lat: undefined }),
      record(1),
      record(2),
    ]))
    expect(timeline).toHaveLength(2)
    // the clock runs from the first timestamp (even of a record without GPS), so only differences matter
    expect((timeline[1].elapsedSec as number) - (timeline[0].elapsedSec as number)).toBe(5)
  })

  it('uses null for missing values and drops zero heart rates', () => {
    const [point] = extractTrackTimeline(fit([record(0, {
      distance: undefined,
      heart_rate: 0,
      enhanced_altitude: undefined,
    })]))
    expect(point.heartRate).toBeNull()
    expect(point.altitudeM).toBeNull()
  })

  it('measures the distance from the coordinates when no record has one', () => {
    const timeline = extractTrackTimeline(fit([0, 1, 2].map(i => record(i, { distance: undefined }))))
    expect(timeline[0].distanceKm).toBe(0)
    expect(timeline[2].distanceKm as number).toBeGreaterThan(timeline[1].distanceKm as number)
    expect(timeline[2].distanceKm as number).toBeCloseTo(0.2224, 3)
  })

  it('computes the recent heart rate on the full records, so downsampling does not blank it', () => {
    // 1 record / s for an hour, every 7th reading missing; 36 points leave ~100 s between points
    const records = Array.from({ length: 3600 }, (_, i) => record(i, {
      timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, i)),
      heart_rate: i % 7 === 3 ? undefined : 130,
    }))
    const timeline = extractTrackTimeline(fit(records), 36)
    expect(timeline).toHaveLength(36)
    expect(timeline.every(p => p.heartRate === 130)).toBe(true)
  })

  it('leaves out paused time: stop events (and the gap rule without them)', () => {
    // 0.02 km per 5 s; records 20..39 are one hour later, no distance change over the gap
    const base = (i: number) => (i < 20 ? i : i - 1)
    const records = Array.from({ length: 40 }, (_, i) => record(i, {
      timestamp: new Date(Date.UTC(2026, 0, 1, 0, 0, i * 5) + (i >= 20 ? 3_600_000 : 0)),
      distance: base(i) * 0.02,
    }))
    const gapRule = extractTrackTimeline(fit(records))
    expect(gapRule[39].elapsedSec as number).toBeLessThan(200)
    const withEvents = extractTrackTimeline({
      ...fit(records),
      events: [{
        event: 'timer',
        event_type: 'stop_all',
        timestamp: new Date(Date.UTC(2026, 0, 1, 0, 1, 35)) 
      }, {
        event: 'timer',
        event_type: 'start',
        timestamp: new Date(Date.UTC(2026, 0, 1, 1, 1, 40)) 
      }],
    } as unknown as ParsedFit)
    expect(withEvents[39].elapsedSec as number).toBeLessThan(200)
  })

  it('uses the first valid timestamp as the base even when the first point has none', () => {
    const timeline = extractTrackTimeline(fit([
      record(0, { timestamp: undefined as unknown as Date }),
      record(1),
      record(2),
    ]))
    expect(timeline[0].elapsedSec).toBeNull()
    expect((timeline[2].elapsedSec as number) - (timeline[1].elapsedSec as number)).toBe(5)
  })

  it('falls back to coordinates when every distance is 0', () => {
    const timeline = extractTrackTimeline(fit([0, 1, 2].map(i => record(i, { distance: 0 }))))
    expect(timeline[2].distanceKm as number).toBeCloseTo(0.2224, 3)
  })
})
