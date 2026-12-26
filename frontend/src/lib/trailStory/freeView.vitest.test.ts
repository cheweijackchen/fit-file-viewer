import { describe, expect, it } from 'vitest'
import type { StageView } from '@/lib/shareVideo/types'
import {
  computeViewLimits,
  focalLengthPx,
  isWithinViewLimits,
  MAX_VIEW_PITCH_DEG,
  MIN_VIEW_DISTANCE_M,
  panView,
  rotateView,
  unlockedViewLimits,
  zoomView,
} from './freeView'

const view: StageView = {
  target: {
    lat: 24,
    lng: 121,
  },
  distanceM: 1000,
  bearingDeg: 0,
  pitchDeg: 0,
  aimOffsetDeg: 0,
}
const limits = computeViewLimits([{
  lat: 23.9,
  lng: 120.9,
}, {
  lat: 24.1,
  lng: 121.1,
}])
const center = {
  x: 0,
  y: 0,
}
const focal = 1000
const metersNorth = (next: StageView) => (next.target.lat - view.target.lat) * 111_195
const metersEast = (next: StageView) => (next.target.lng - view.target.lng) * 111_195 * Math.cos(24 * Math.PI / 180)

describe('freeView', () => {
  it('uses the frame height as the vertical field of view', () => {
    expect(focalLengthPx(600)).toBeCloseTo(900)
  })

  it('moves the ground 1:1 with the pointer, looking straight down', () => {
    // 100px at distance 1000 and focal 1000 = 100 m.
    const right = panView(view, center, {
      x: 100,
      y: 0,
    }, focal, limits)
    const down = panView(view, center, {
      x: 0,
      y: 100,
    }, focal, limits)

    expect(metersEast(right)).toBeCloseTo(-100, 0)
    expect(metersNorth(right)).toBeCloseTo(0, 5)
    expect(metersNorth(down)).toBeCloseTo(100, 0)
  })

  it('follows the bearing', () => {
    const next = panView({
      ...view,
      bearingDeg: 90,
    }, center, {
      x: 0,
      y: 100,
    }, focal, limits)

    expect(metersEast(next)).toBeCloseTo(100, 0)
    expect(metersNorth(next)).toBeCloseTo(0, 0)
  })

  it('covers more ground for the same drag when tilted', () => {
    const next = panView({
      ...view,
      pitchDeg: 60,
    }, center, {
      x: 0,
      y: 100,
    }, focal, limits)

    // Ground point of the pixel 100px below the target: h = 500, look = 60 deg.
    const look = Math.PI / 3
    const along = (500 / (Math.cos(look) + (0.1 * Math.sin(look)))) * (Math.sin(look) - (0.1 * Math.cos(look)))
    expect(metersNorth(next)).toBeCloseTo((1000 * Math.sin(look)) - along, 0)
    expect(metersNorth(next)).toBeGreaterThan(150)
  })

  it('stays finite above the horizon and inside the limits', () => {
    const next = panView({
      ...view,
      pitchDeg: MAX_VIEW_PITCH_DEG,
    }, {
      x: 0,
      y: -2000,
    }, {
      x: 1e7,
      y: 2000,
    }, focal, limits)

    expect(next.target.lng).toBe(limits.west)
    expect(next.target.lat).toBeGreaterThanOrEqual(limits.south)
    expect(next.target.lat).toBeLessThanOrEqual(limits.north)
    expect(panView(view, center, center, 0, limits)).toBe(view)
  })

  it('limits zoom, pitch and bearing', () => {
    expect(zoomView(view, 0.5, limits).distanceM).toBe(500)
    expect(zoomView(view, 1e-6, limits).distanceM).toBe(MIN_VIEW_DISTANCE_M)
    expect(zoomView(view, 1e6, limits).distanceM).toBe(limits.maxDistanceM)
    expect(zoomView(view, Number.NaN, limits)).toBe(view)
    expect(rotateView(view, -30, 200)).toMatchObject({
      bearingDeg: 330,
      pitchDeg: MAX_VIEW_PITCH_DEG,
    })
    expect(rotateView(view, 0, -10).pitchDeg).toBe(0)
  })

  it('lets the target pass the route by the box itself, and by 5 km at least', () => {
    // A 0.2 degree box: its own height on each side.
    expect(limits.south).toBeCloseTo(23.7)
    expect(limits.north).toBeCloseTo(24.3)
    expect(limits.west).toBeCloseTo(120.7)
    expect(limits.east).toBeCloseTo(121.3)

    const short = computeViewLimits([view.target])
    expect((short.north - view.target.lat) * 111_195).toBeCloseTo(5000, 0)
    expect((short.east - view.target.lng) * 111_195 * Math.cos(24 * Math.PI / 180)).toBeCloseTo(5000, 0)
    expect(short.maxDistanceM).toBe(20_000)
  })

  it('reaches nearly the whole world unlocked', () => {
    expect(unlockedViewLimits(limits)).toEqual({
      west: -180,
      east: 180,
      south: -70,
      north: 70,
      maxDistanceM: 2_000_000,
    })
  })

  it.each([78, -78])('loses no range by unlocking near a pole (%d)', (lat) => {
    const locked = computeViewLimits([{
      lat,
      lng: 179.99,
    }])
    const unlocked = unlockedViewLimits(locked)

    expect(unlocked.south).toBeLessThanOrEqual(locked.south)
    expect(unlocked.north).toBeGreaterThanOrEqual(locked.north)
    expect(unlocked.east).toBeGreaterThanOrEqual(locked.east)
    expect(unlocked.maxDistanceM).toBeGreaterThanOrEqual(locked.maxDistanceM)
    // Even the farthest camera, lying flat, stays short of the pole.
    const farthestLat = Math.max(-unlocked.south, unlocked.north) + (unlocked.maxDistanceM / 111_195)
    expect(farthestLat).toBeLessThan(90)
  })

  it('tells whether a view is within the limits', () => {
    const at = (lat: number, lng: number, distanceM = 1000) => isWithinViewLimits({
      ...view,
      target: {
        lat,
        lng,
      },
      distanceM,
    }, limits)

    expect(at(24, 121)).toBe(true)
    expect(at(limits.north, limits.west, limits.maxDistanceM)).toBe(true)
    expect(at(limits.north + 0.01, 121)).toBe(false)
    expect(at(limits.south - 0.01, 121)).toBe(false)
    expect(at(24, limits.east + 0.01)).toBe(false)
    expect(at(24, limits.west - 0.01)).toBe(false)
    expect(at(24, 121, limits.maxDistanceM + 1)).toBe(false)
  })
})
