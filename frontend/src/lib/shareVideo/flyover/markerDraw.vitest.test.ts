import { describe, expect, it, vi } from 'vitest'
import { drawMarkerShape, screenHeading } from './markerDraw'
import { buildFlyoverRoute } from './route'
import type { VideoContext2D } from '../types'

/** ~1.1 km heading due east. */
const eastward = buildFlyoverRoute(Array.from({ length: 11 }, (_, i) => ({
  lat: 24,
  lng: 121 + (i * 0.001),
  altitudeM: 0,
})))

/** North-up screen: y grows southwards. */
const northUp = (lng: number, lat: number) => ({
  x: (lng - 121) * 100_000,
  y: (24 - lat) * 100_000,
})

describe('screenHeading', () => {
  const heading = (distanceM: number, project = northUp, route = eastward) => screenHeading({
    route,
    project,
    distanceM,
    stepM: 30,
    cameraBearingDeg: 0,
  })

  it('points along the projected direction of travel, at both ends too', () => {
    for (const distanceM of [0, eastward.totalM / 2, eastward.totalM]) {
      expect(heading(distanceM)).toBeCloseTo(Math.PI / 2, 2)
    }
  })

  it('follows the screen, not the compass', () => {
    // A view rotated so that east is up.
    const eastUp = (lng: number, lat: number) => {
      const p = northUp(lng, lat)
      return {
        x: p.y,
        y: -p.x,
      }
    }
    expect(heading(500, eastUp)).toBeCloseTo(0, 2)
  })

  it('stays finite on a route with no length', () => {
    const single = buildFlyoverRoute([{
      lat: 24,
      lng: 121,
      altitudeM: 0,
    }])
    expect(Number.isFinite(heading(0, northUp, single))).toBe(true)
  })
})

describe('drawMarkerShape', () => {
  function draw(style: 'dot' | 'arrow', scale: number, headingRad: number) {
    const ctx = {
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      lineWidth: 0,
    }
    drawMarkerShape(ctx as unknown as VideoContext2D, {
      x: 100,
      y: 100,
      style,
      scale,
      headingRad,
      fill: 'white',
      ring: 'red',
    })
    return ctx
  }

  it('scales the dot and its ring', () => {
    const ctx = draw('dot', 2, 0)
    expect(ctx.arc).toHaveBeenCalledWith(100, 100, 44, 0, Math.PI * 2)
    expect(ctx.lineWidth).toBe(16)
  })

  it('puts the arrow tip in the heading direction', () => {
    const [x, y] = draw('arrow', 1, Math.PI / 2).moveTo.mock.calls[0]
    expect(x).toBeCloseTo(133)
    expect(y).toBeCloseTo(100)
  })
})
