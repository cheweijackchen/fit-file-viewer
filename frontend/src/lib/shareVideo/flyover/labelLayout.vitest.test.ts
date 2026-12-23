import { describe, expect, it } from 'vitest'
import { FADE_MS, isInSight, type LabelItem, type LabelView, placeLabels, planLabels, projectPoint, runAlpha } from './labelLayout'

/** A camera 1000 m up, looking north and straight down. */
const view = (patch: Partial<LabelView> = {}): LabelView => ({
  pose: {
    lat: 24,
    lng: 121,
    altitudeM: 1000,
    bearingDeg: 0,
    pitchDeg: 0,
  },
  focal: 1000,
  center: {
    x: 500,
    y: 500,
  },
  bounds: {
    left: 0,
    top: 0,
    right: 1000,
    bottom: 1000,
  },
  reserved: [],
  terrain: null,
  ...patch,
})

const item = (lng: number, lat: number): LabelItem => ({
  lng,
  lat,
  altM: 0,
  width: 100,
  height: 50,
})

describe('projectPoint', () => {
  it('puts the point below the camera in the middle and north above it', () => {
    expect(projectPoint(view(), 121, 24, 0)).toEqual({
      x: 500,
      y: 500,
    })
    expect(projectPoint(view(), 121, 24.001, 0)!.y).toBeLessThan(500)
    expect(projectPoint(view(), 121.001, 24, 0)!.x).toBeGreaterThan(500)
  })

  it('is null behind the camera', () => {
    expect(projectPoint(view(), 121, 24, 2000)).toBeNull()
  })
})

describe('isInSight', () => {
  const pose = {
    ...view().pose,
    pitchDeg: 80,
    altitudeM: 100,
  }
  const target = {
    lng: 121,
    lat: 24.05,
    altM: 0,
  }

  it('is hidden by a ridge between the camera and the point', () => {
    expect(isInSight(pose, target, () => 0)).toBe(true)
    expect(isInSight(pose, target, (_, lat) => (lat > 24.02 && lat < 24.03 ? 500 : 0))).toBe(false)
  })
})

describe('placeLabels', () => {
  const near = [item(121, 24), item(121.0001, 24)]

  it('keeps the first of two overlapping labels, and the one already shown', () => {
    expect(placeLabels(near, view()).map(p => p.index)).toEqual([0])
    expect(placeLabels(near, view(), new Map([[1, 0]])).map(p => p.index)).toEqual([1])
  })

  it('leaves reserved areas free', () => {
    const reserved = [{
      left: 480,
      right: 520,
      top: 480,
      bottom: 520,
    }]
    // Too wide a reserved area for any position.
    expect(placeLabels(near, view({
      reserved: [{
        left: 400,
        right: 600,
        top: 0,
        bottom: 1000,
      }],
    }))).toEqual([])
    expect(placeLabels(near, view({ reserved }))[0].offset).toBeLessThan(0)
  })

  it('keeps other labels off the leader of a raised one', () => {
    const reserved = [{
      left: 480,
      right: 520,
      top: 480,
      bottom: 520,
    }]
    // The second point sits where the first label's leader runs, just above the reserved area.
    const items = [item(121, 24), item(121, 24.00004)]
    expect(placeLabels(items, view({ reserved })).map(p => p.index)).toEqual([0])
  })

  it('lets a name push out an elevation figure that was there first', () => {
    const items = [item(121, 24), {
      ...item(121, 24),
      offset: 25,
      minor: true,
    }]
    expect(placeLabels(items, view(), new Map([[1, 25]])).map(p => p.index)).toEqual([0])
  })

  it('hangs a label below a point at the top of the frame', () => {
    const top = view({
      center: {
        x: 500,
        y: 20,
      },
    })
    expect(placeLabels(near, top)[0].offset).toBeGreaterThan(0)
  })
})

describe('planLabels', () => {
  const items = [item(121, 24)]

  it('does not blink when a label is blocked for a moment', () => {
    // Blocked between 2.0 and 2.2 s: it stays away for the cooldown, then comes back once.
    const blocked = [{
      left: 0,
      right: 1000,
      top: 0,
      bottom: 1000,
    }]
    const runs = planLabels(items, t => view(t >= 2000 && t < 2200 ? { reserved: blocked } : {}), 6000)[0]
    expect(runs).toHaveLength(2)
    expect(runs[1].startMs - runs[0].endMs).toBeGreaterThanOrEqual(1000)
  })

  it('leaves out a label that would only flash', () => {
    const elsewhere = view({
      pose: {
        ...view().pose,
        lat: 30,
      },
    })
    expect(planLabels(items, t => (t >= 2000 && t <= 2300 ? view() : elsewhere), 6000)[0]).toEqual([])
  })

  it('fades inside a run, but not at the ends of the video', () => {
    const runs = [{
      startMs: 1000,
      endMs: 4000,
      offset: 0,
    }]
    expect(runAlpha(runs, 1000, 6000)).toBe(0)
    expect(runAlpha(runs, 1000 + FADE_MS, 6000)).toBe(1)
    expect(runAlpha(runs, 5000, 6000)).toBe(0)
    expect(runAlpha([{
      startMs: 0,
      endMs: 6000,
      offset: 0,
    }], 0, 6000)).toBe(1)
  })
})
