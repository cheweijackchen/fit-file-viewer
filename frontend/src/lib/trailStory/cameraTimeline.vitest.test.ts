import { describe, expect, it } from 'vitest'
import { type FlyoverCameraView, placeCameraViews } from '@/lib/shareVideo/flyover/cameraViews'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import { cameraTravel, dragView, findViewSlot, repaceCameraViews, retimeCameraView, viewBounds, viewShareAt } from './cameraTimeline'
import { createDemoTrailRoute } from './demoRoute'
import { DEFAULT_TIMELINE_PARTS } from './settings'

const TRAVEL = {
  startMs: 0,
  endMs: 40_000,
}
const REGION = {
  startMs: 1000,
  endMs: 39_000,
}

const view = (id: string, startMs: number, holdMs = 2000): FlyoverCameraView => ({
  id,
  arrivalShare: viewShareAt(startMs, TRAVEL),
  holdMs,
  bearingOffsetDeg: 0,
  pitchDeg: 60,
  distanceRatio: 1,
})
const place = (views: FlyoverCameraView[], travel = TRAVEL) => placeCameraViews(views, travel).placed

describe('cameraTravel', () => {
  it('lies inside the video', () => {
    const travel = cameraTravel(40_000, DEFAULT_TIMELINE_PARTS)

    expect(travel.startMs).toBeGreaterThan(0)
    expect(travel.endMs).toBeLessThan(40_000)
  })
})

describe('dragView', () => {
  const origin = {
    startMs: 10_000,
    endMs: 12_000,
  }

  it('changes the hold from the right edge and leaves the arrival', () => {
    expect(dragView(origin, 'end', 2040, REGION)).toEqual({
      startMs: 10_000,
      endMs: 14_000,
    })
  })

  it('keeps at least half a second and at most twenty', () => {
    expect(dragView(origin, 'end', -9000, REGION).endMs).toBe(10_500)
    expect(dragView(origin, 'end', 90_000, REGION).endMs).toBe(30_000)
    expect(dragView(origin, 'start', 9000, REGION).startMs).toBe(11_500)
  })

  it('moves without changing the length and stays in the region', () => {
    expect(dragView(origin, 'move', 90_000, REGION)).toEqual({
      startMs: 37_000,
      endMs: 39_000,
    })
  })
})

describe('viewBounds', () => {
  it('keeps a second from the neighbors', () => {
    const placed = place([view('a', 5000), view('b', 20_000), view('c', 30_000)])

    expect(viewBounds(placed, 'b', REGION)).toEqual({
      startMs: 8000,
      endMs: 29_000,
    })
  })
})

describe('findViewSlot', () => {
  const placed = place([view('a', 10_000)])

  it('takes the playhead when there is room', () => {
    expect(findViewSlot(placed, REGION, 20_000)).toEqual({
      kind: 'here',
      startMs: 20_000,
      endMs: 22_000,
    })
  })

  it('is inside on a view', () => {
    expect(findViewSlot(placed, REGION, 11_000)).toEqual({ kind: 'inside' })
  })

  it('offers the nearest room, shortened when it is tight', () => {
    expect(findViewSlot(placed, REGION, 0).kind).toBe('nearby')
    expect(findViewSlot(placed, REGION, 8200)).toEqual({
      kind: 'here',
      startMs: 8200,
      endMs: 9000,
    })
  })

  it('is full without room', () => {
    const crowded = place([view('a', 1000, 20_000), view('b', 22_000, 17_000)])

    expect(findViewSlot(crowded, REGION, 0)).toEqual({ kind: 'full' })
  })
})

describe('retimeCameraView', () => {
  it('rewrites only the view that moved', () => {
    const views = [view('a', 5000), view('b', 20_000)]
    const next = retimeCameraView(views, 'b', {
      startMs: 25_000,
      endMs: 28_000,
    }, TRAVEL)

    expect(next[0]).toBe(views[0])
    expect(next[1]).toMatchObject({
      arrivalShare: 0.625,
      holdMs: 3000,
    })
  })

  it('keeps a view that does not fit from taking the place of the one being moved', () => {
    const short = {
      startMs: 0,
      endMs: 8000,
    }
    const views = [view('a', 1000), view('b', 6000), view('c', 6500)].map(v => ({
      ...v,
      arrivalShare: v.arrivalShare * 5,
    }))
    const before = placeCameraViews(views, short)
    expect(before.unplaced.map(v => v.id)).toEqual(['c'])

    const moved = retimeCameraView(views, 'b', {
      startMs: before.placed[1].startMs + 500,
      endMs: before.placed[1].endMs,
    }, short)

    expect(placeCameraViews(moved, short).unplaced.map(v => v.id)).toEqual(['c'])
  })
})

describe('repaceCameraViews', () => {
  const { data } = createDemoTrailRoute('Demo')

  it('keeps the view at the same place of the route', () => {
    const [moved] = repaceCameraViews([view('a', 16_000)], data, 'distance', 'time')

    expect(createTravelPacing(data, 'time').progressAt(moved.arrivalShare))
      .toBeCloseTo(createTravelPacing(data, 'distance').progressAt(0.4), 3)
  })

  it('leaves the views alone when the pacing does not change', () => {
    const views = [view('a', 16_000)]

    expect(repaceCameraViews(views, data, 'distance', 'distance')).toBe(views)
  })
})
