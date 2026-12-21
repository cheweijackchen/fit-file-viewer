import { describe, expect, it } from 'vitest'
import {
  buildRecentHeartRate,
  buildTimerClock,
  pausesFromEvents,
  type ClockRecord,
} from './timerClock'

const rec = (timeMs: number | null, distanceKm: number | null): ClockRecord => ({
  timeMs,
  distanceKm,
  lat: null,
  lng: null,
})

/** 1 record / 30 s, 0.005 km per record (6:00/km); optionally a stop in the middle. */
function walk(pauseAtIndex: number | null, pauseSec: number) {
  const records: ClockRecord[] = []
  let ms = 0
  for (let i = 0; i <= 40; i++) {
    if (i === pauseAtIndex) {
      ms += pauseSec * 1000
    }
    records.push(rec(ms, i * 0.005))
    ms += 30_000
  }
  return records
}

describe('buildTimerClock', () => {
  it('counts the wall clock when nothing pauses', () => {
    const clock = buildTimerClock(walk(null, 0), [])
    expect(clock[0]).toBe(0)
    expect(clock[40]).toBe(1200)
  })

  it('leaves out a pause without timer events: long gap and no movement', () => {
    // record 20 arrives one hour late at the same odometer value
    const records = walk(null, 0).map((r, i) => (i >= 20 ? rec((r.timeMs as number) + 3_600_000, 0.095) : r))
    const clock = buildTimerClock(records, null)
    // the whole stand-still gap (its 30 s step included) is left out
    expect(clock[19]).toBe(570)
    expect(clock[20]).toBe(570)
    expect(clock[40]).toBe(1170)
  })

  it('still counts a long gap while moving (e.g. recording gap on the trail)', () => {
    const records = walk(null, 0).map((r, i) => (i >= 20 ? rec((r.timeMs as number) + 120_000, r.distanceKm) : r))
    expect(buildTimerClock(records, null)[40]).toBe(1320)
  })

  it('still counts a rest the device kept recording every few seconds', () => {
    const records: ClockRecord[] = Array.from({ length: 121 }, (_, i) => rec(i * 10_000, 0.5))
    expect(buildTimerClock(records, null)[120]).toBe(1200)
  })

  it('uses timer events when given: a pause is excluded even if it has no wide gap', () => {
    const records = walk(null, 0)
    const clock = buildTimerClock(records, [{
      startMs: 300_000,
      endMs: 600_000 
    }])
    expect(clock[40]).toBe(900)
  })

  it('trusts timer events that hold no pause: a long still gap keeps counting', () => {
    // timer events exist but never stop (no auto-pause); smart recording leaves a 1 h still gap
    const records = walk(null, 0).map((r, i) => (i >= 20 ? rec((r.timeMs as number) + 3_600_000, i >= 20 ? 0.095 : r.distanceKm) : r))
    expect(buildTimerClock(records, [])[40]).toBe(4800)
  })

  it('does not count a gap twice when one timestamp jumps backwards', () => {
    const clock = buildTimerClock([rec(0, 0), rec(499_000, 1), rec(100_000, 1.1), rec(501_000, 1.2)], [])
    expect(clock).toEqual([0, 499, 499, 501])
  })

  it('starts at 0 on the first timestamp and carries the clock over records without one', () => {
    const clock = buildTimerClock([rec(null, 0), rec(1000, 0), rec(null, 0), rec(4000, 0)], [])
    expect(clock).toEqual([null, 0, 0, 3])
  })
})

describe('pausesFromEvents', () => {
  const ev = (event_type: string, timeMs: number, event = 'timer') => ({
    event,
    event_type,
    timeMs 
  })

  it('pairs timer stops with the next start and ignores other events', () => {
    expect(pausesFromEvents([
      ev('start', 0),
      ev('stop_all', 100),
      ev('marker', 120, 'lap'),
      ev('start', 400),
      ev('stop_all', 800),
    ], 1000)).toEqual([{
      startMs: 100,
      endMs: 400 
    }, {
      startMs: 800,
      endMs: 1000 
    }])
  })

  it('returns nothing without timer stops', () => {
    expect(pausesFromEvents([ev('start', 0)], 1000)).toEqual([])
  })

  it('returns null when there are no timer events at all', () => {
    expect(pausesFromEvents([ev('marker', 120, 'lap')], 1000)).toBeNull()
    expect(pausesFromEvents([], 1000)).toBeNull()
  })
})

describe('buildRecentHeartRate', () => {
  it('averages the last 10 timer seconds', () => {
    const clock = Array.from({ length: 30 }, (_, i) => i)
    const hr = clock.map(i => 100 + i)
    // window (t-10, t]: t-9 .. t
    expect(buildRecentHeartRate(clock, hr)[20]).toBeCloseTo(115.5, 9)
  })

  it('keeps the last valid value over gaps and is null only before the first reading', () => {
    const clock = Array.from({ length: 200 }, (_, i) => i)
    const hr = clock.map(i => (i < 5 ? null : (i % 7 === 0 ? null : 120)))
    const out = buildRecentHeartRate(clock, hr)
    expect(out.slice(0, 5)).toEqual([null, null, null, null, null])
    expect(out.slice(5).every(v => v === 120)).toBe(true)
    // a window with no reading at all keeps the previous mean
    const sparse = buildRecentHeartRate([0, 1, 100, 101], [90, null, null, null])
    expect(sparse).toEqual([90, 90, 90, 90])
  })
})
