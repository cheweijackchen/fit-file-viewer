import { describe, expect, it } from 'vitest'
import { Taiwan100MountainPeak } from '@/constants/peaks'
import { cameraViewRegion } from '@/lib/shareVideo/flyover/cameraViews'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { type CameraSuggestion, type PeakId, suggestCameraViews } from './cameraSuggestions'
import { cameraTravel, NEW_VIEW_HOLD_MS } from './cameraTimeline'
import { DEFAULT_TRAIL_STORY_SETTINGS } from './settings'
import type { ShareRenderData } from '../shareImage/types'

const { timelineParts } = DEFAULT_TRAIL_STORY_SETTINGS

/** [lat, lng, altitude m or null, activity seconds] */
type Waypoint = [number, number, number | null, number?]

/** A route through the waypoints with points about every 20 m, one second per meter unless a time is given. */
function route(waypoints: Waypoint[]): ShareRenderData {
  const trackPoints: ShareRenderData['trackPoints'] = []
  const timeline: NonNullable<ShareRenderData['timeline']> = []
  let elapsed = 0
  waypoints.forEach(([lat, lng, altitude, time], i) => {
    const previous = waypoints[i - 1] ?? waypoints[i]
    const meters = Math.hypot((lat - previous[0]) * 111_000, (lng - previous[1]) * 102_000)
    const steps = i === 0 ? 1 : Math.max(1, Math.round(meters / 20))
    const endTime = time ?? elapsed + meters
    for (let s = 1; s <= steps; s++) {
      const f = s / steps
      trackPoints.push({
        lat: previous[0] + ((lat - previous[0]) * f),
        lng: previous[1] + ((lng - previous[1]) * f),
      })
      timeline.push({
        elapsedSec: elapsed + ((endTime - elapsed) * f),
        distanceKm: null,
        heartRate: null,
        altitudeM: altitude === null || previous[2] === null ? null : previous[2] + ((altitude - previous[2]) * f),
      })
    }
    elapsed = endTime
  })
  return {
    stats: {} as ShareRenderData['stats'],
    trackPoints,
    timeline,
    elevationSamples: [],
  }
}

const suggest = (data: ShareRenderData, durationMs = 60_000, travelPacing: FlyoverTravelPacing = 'distance') => suggestCameraViews({
  data,
  durationMs,
  timelineParts,
  travelPacing,
})

const summit = (id: PeakId, altitude: number | null = Taiwan100MountainPeak[id].elevation): Waypoint => {
  const { lat, lng } = Taiwan100MountainPeak[id].coordinate
  return [lat, lng, altitude]
}

/** A point `southM` south of the summit. */
const below = (id: PeakId, southM: number, altitude: number | null): Waypoint => {
  const [lat, lng] = summit(id)
  return [lat - (southM / 111_000), lng, altitude]
}

const ids = (suggestions: CameraSuggestion[]) => suggestions.map(s => (s.kind === 'peak' ? s.peakId : s.kind))

const ready = () => expect.objectContaining({
  bearingOffsetDeg: 0,
  pitchDeg: 65,
  distanceRatio: 1.5,
})

/** Somewhere without any 100 Peaks summit (a suburban hill). */
const HILL = {
  lat: 25.1,
  lng: 121.55,
}
const hill = (eastM: number, altitude: number | null, time?: number): Waypoint => [HILL.lat, HILL.lng + (eastM / 100_700), altitude, time]

describe('suggestCameraViews', () => {
  it('marks the summit of a solo climb once, with the peak over the highest point', () => {
    const data = route([below('P001', 3000, 3200), summit('P001'), below('P001', 3000, 3200)])
    const [only, ...rest] = suggest(data)

    expect(rest).toEqual([])
    expect(only).toMatchObject({
      kind: 'peak',
      peakId: 'P001',
      elevationM: 3952,
      view: ready(),
    })
    expect(only.routeProgress).toBeCloseTo(0.5, 2)
    const travel = cameraTravel(60_000, timelineParts)
    expect(only.arrivalMs).toBeCloseTo(travel.startMs + (only.arrivalShare * (travel.endMs - travel.startMs)))
    expect(createTravelPacing(data).progressAt(only.arrivalShare)).toBeCloseTo(only.routeProgress)
  })

  it('leaves room for a whole new view when the route ends on the summit', () => {
    const [only] = suggest(route([below('P001', 3000, 3200), summit('P001')]))
    const region = cameraViewRegion(cameraTravel(60_000, timelineParts))

    expect(only.routeProgress).toBeGreaterThan(0.99)
    expect(only.arrivalMs).toBe(region.endMs - NEW_VIEW_HOLD_MS)
  })

  it('marks the highest point where it is reached, not on the lower hill before it', () => {
    // 15 s leave the travel so short that the new view has to start back on the first hill.
    const [only] = suggest(route([hill(0, 100), hill(1500, 400), hill(2000, 300), hill(3000, 700)]), 15_000)
    const travel = cameraTravel(15_000, timelineParts)

    expect(only.kind).toBe('highest')
    expect(only.reachedMs).toBeGreaterThan(travel.endMs - 200)
    expect(only.reachedMs).toBeLessThanOrEqual(travel.endMs)
    expect(only.arrivalMs).toBe(cameraViewRegion(travel).endMs - NEW_VIEW_HOLD_MS)
  })

  it('takes the first visit of a summit the route crosses twice', () => {
    const data = route([below('P001', 2000, 3400), summit('P001'), below('P001', -600, 3700), summit('P001'), below('P001', 2000, 3400)])
    const result = suggest(data)

    expect(ids(result)).toEqual(['P001'])
    expect(result[0].routeProgress).toBeCloseTo(2000 / 5200, 2)
  })

  it('takes the first visit of a highest point the route crosses twice at the same altitude', () => {
    const result = suggest(route([hill(0, 100), hill(1000, 501), hill(2000, 300), hill(1000, 500), hill(0, 100)]))

    expect(ids(result)).toEqual(['highest'])
    expect(result[0].routeProgress).toBeCloseTo(0.25, 2)
  })

  it('takes the visit that reads higher, so the mark is on the top of the altitude profile', () => {
    const result = suggest(route([hill(0, 100), hill(1000, 500), hill(2000, 300), hill(1000, 510), hill(0, 100)]))

    expect(ids(result)).toEqual(['highest'])
    // Smoothing moves a sharp top a little towards its gentler side.
    expect(Math.abs(result[0].routeProgress - 0.75)).toBeLessThan(0.02)
  })

  it('finds a turnaround summit that lies between two points', () => {
    const [lat, lng] = summit('P001')
    const data = route([below('P001', 2000, 3400), below('P001', 50, 3950)])
    data.trackPoints.push({
      lat: lat + (60 / 111_000),
      lng,
    }, data.trackPoints[data.trackPoints.length - 1])
    data.timeline!.push(data.timeline![0], data.timeline![0])

    expect(ids(suggest(data))).toContain('P001')
  })

  it('keeps the three highest summits of a traverse, in route order', () => {
    const peaks: PeakId[] = ['P002', 'P001', 'P100', 'P099', 'P005']
    const result = suggest(route([below('P002', 30_000, 1000), ...peaks.map(id => summit(id))]))
    const expected = [...peaks]
      .sort((a, b) => Taiwan100MountainPeak[b].elevation - Taiwan100MountainPeak[a].elevation)
      .slice(0, 3)

    expect(ids(result)).toEqual(peaks.filter(id => expected.includes(id)))
  })

  it('leaves out a higher point of the ridge when three summits fill the list', () => {
    const summits: PeakId[] = ['P034', 'P035', 'P037']
    const [lat, lng] = summit('P035')
    // A bump of the ridge, more than 300 m from every summit and a little higher than all of them.
    const bump: Waypoint = [lat, lng + (600 / 101_500), 3460]
    const data = route([below('P034', 4000, 2600), summit('P034'), summit('P035'), bump, summit('P037')])

    expect(ids(suggest(data)).sort()).toEqual(summits)
    // With a place left, the same bump is suggested.
    expect(ids(suggest(route([below('P034', 4000, 2600), summit('P034'), summit('P035'), bump])))).toEqual(['P034', 'P035', 'highest'])
  })

  it('keeps both a summit and a highest point more than 300 m from it', () => {
    const data = route([below('P100', 2000, 2600), summit('P100'), below('P100', -1500, 3300)])

    expect(ids(suggest(data))).toEqual(['P100', 'highest'])
  })

  it('suggests nothing on a level route or a long gentle one', () => {
    expect(suggest(route([hill(0, 10), hill(5000, 40), hill(10_000, 10)]))).toEqual([])
    // 150 m over 42 km is 0.36%.
    expect(suggest(route([hill(0, 10), hill(21_000, 165), hill(42_000, 10)]))).toEqual([])
  })

  it('does not take a GPS spike for the highest point', () => {
    const data = route([hill(0, 100), hill(2000, 400), hill(4000, 100)])
    data.timeline![20] = {
      ...data.timeline![20],
      altitudeM: 900,
    }

    // The smoothed top is flat: the arrival may be a few tens of meters early.
    expect(suggest(data)[0].routeProgress).toBeCloseTo(0.5, 1)
  })

  it('only looks for summits without altitude data', () => {
    expect(ids(suggest(route([below('P001', 2000, null), summit('P001', null), below('P001', 2000, null)])))).toEqual(['P001'])
    expect(suggest(route([hill(0, null), hill(3000, null)]))).toEqual([])
  })

  it('skips the first 5% of the route, but not a later return', () => {
    expect(suggest(route([summit('P001'), below('P001', 3000, 3300)]))).toEqual([])

    const loop = suggest(route([summit('P001'), below('P001', 3000, 3300), summit('P001'), below('P001', 1000, 3700)]))
    expect(ids(loop)).toEqual(['P001'])
    expect(loop[0].routeProgress).toBeCloseTo(6 / 7, 2)
  })

  it('arrives when a rest on the summit starts when pacing by activity time', () => {
    const data = route([
      hill(0, 100, 0),
      hill(2000, 600, 1000),
      // Half an hour on top, the GPS wandering a little.
      hill(2008, 600, 1900),
      hill(2000, 600, 2800),
      hill(0, 100, 3600),
    ])
    const [byTime] = suggest(data, 60_000, 'time')
    const pacing = createTravelPacing(data, 'time')

    expect(byTime.arrivalShare).toBeCloseTo(pacing.tauAt(byTime.routeProgress))
    // Reached about when the rest starts, and the moving point is still there well into it.
    expect(Math.abs(byTime.arrivalShare - pacing.tauAt(2000 / 4016))).toBeLessThan(0.03)
    expect(pacing.progressAt(byTime.arrivalShare + 0.3)).toBeCloseTo(0.5, 1)
    expect(byTime.arrivalShare).toBeLessThan(0.3)
    expect(suggest(data)[0].arrivalShare).toBeCloseTo(0.5, 1)
  })

  it('stays inside the placeable part of a 15 second video', () => {
    const data = route([below('P001', 3000, 3200), summit('P001')])
    const region = cameraViewRegion(cameraTravel(15_000, timelineParts))
    const [only] = suggest(data, 15_000)

    expect(only.arrivalMs).toBeGreaterThanOrEqual(region.startMs)
    expect(only.arrivalMs + NEW_VIEW_HOLD_MS).toBeLessThanOrEqual(region.endMs)
  })
})
