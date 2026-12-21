import { describe, expect, it } from 'vitest'
import {
  distanceToX,
  elevationRange,
  elevationToY,
  interpolateElevation,
  planRibbonLayout,
  profilePoints,
  resampleProfile,
} from './elevationRibbonMath'

const samples = [
  {
    distanceKm: 0,
    elevationM: 100 
  },
  {
    distanceKm: 2,
    elevationM: 300 
  },
  {
    distanceKm: 4,
    elevationM: 200 
  },
]
const chart = {
  x: 10,
  y: 100,
  width: 200,
  height: 100 
}

describe('interpolateElevation', () => {
  it('is linear between samples and clamped at the ends', () => {
    expect(interpolateElevation(samples, 1)).toBe(200)
    expect(interpolateElevation(samples, 3)).toBe(250)
    expect(interpolateElevation(samples, -1)).toBe(100)
    expect(interpolateElevation(samples, 9)).toBe(200)
  })

  it('returns null without samples', () => {
    expect(interpolateElevation([], 1)).toBeNull()
  })
})

describe('resampleProfile', () => {
  it('cuts the profile evenly and finds the true peak', () => {
    const { elevations, peak } = resampleProfile(samples, 4, 5)
    expect(elevations).toEqual([100, 200, 300, 250, 200])
    expect(peak.elevationM).toBe(300)
  })
})

describe('elevation mapping', () => {
  const range = elevationRange([100, 300], 300)

  it('puts the peak near the top and the lowest point near the bottom of the plot', () => {
    expect(elevationToY(300, range, chart)).toBeCloseTo(104)
    expect(elevationToY(100, range, chart)).toBeCloseTo(196)
  })

  it('keeps a flat profile from dividing by zero', () => {
    const flat = elevationRange([500, 500], 500)
    expect(flat.max - flat.min).toBeGreaterThan(0)
    expect(Number.isFinite(elevationToY(500, flat, chart))).toBe(true)
  })

  it('maps distance onto the plot width, clamped', () => {
    expect(distanceToX(0, 4, chart)).toBe(10)
    expect(distanceToX(2, 4, chart)).toBe(110)
    expect(distanceToX(9, 4, chart)).toBe(210)
    expect(distanceToX(1, 0, chart)).toBe(10)
  })

  it('spans the plot with the profile points', () => {
    const points = profilePoints([100, 300, 200], range, chart)
    expect(points[0].x).toBe(10)
    expect(points[2].x).toBe(210)
    expect(points[1].y).toBeLessThan(points[0].y)
  })
})

describe('planRibbonLayout', () => {
  it('scales the design to the frame and keeps the card inside it', () => {
    const { card, chart: plot, unit } = planRibbonLayout({
      width: 1080,
      height: 1920 
    }, true)
    expect(unit).toBeCloseTo(8 / 3)
    expect(card.x).toBeGreaterThan(0)
    expect(card.x + card.width).toBeLessThan(1080)
    expect(card.y + card.height).toBeLessThan(1920)
    expect(plot.x).toBeGreaterThan(card.x)
    expect(plot.y + plot.height).toBeLessThan(card.y + card.height)
  })

  it('moves the subtitle up when there is no title', () => {
    const size = {
      width: 1080,
      height: 1920 
    }
    expect(planRibbonLayout(size, false).title.subBaseline).toBeLessThan(planRibbonLayout(size, true).title.subBaseline)
  })
})
