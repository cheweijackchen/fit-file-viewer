import { describe, expect, it } from 'vitest'
import { FLYOVER_MARKER_SCREEN_Y } from './constants'
import { computeHudLayout, splitCells } from './hudLayout'

const SIZE = {
  width: 1080,
  height: 1920 
}

describe('computeHudLayout', () => {
  const layout = computeHudLayout(SIZE)

  it('scales the 405 wide design to the frame', () => {
    expect(layout.unit).toBeCloseTo(8 / 3)
    expect(layout.altitude.tape.width).toBeCloseTo(62 * 8 / 3)
  })

  it('moves only the marker frame when the camera keeps the point elsewhere', () => {
    const centered = computeHudLayout(SIZE, 0.5)
    expect(centered.marker.centerY).toBe(SIZE.height / 2)
    expect(centered.readouts).toEqual(layout.readouts)
  })

  it('puts the marker frame where the flyover keeps the moving point', () => {
    expect(layout.marker.centerX).toBe(540)
    expect(layout.marker.centerY).toBeCloseTo(SIZE.height * FLYOVER_MARKER_SCREEN_Y)
  })

  it('keeps every element inside the frame and the side bars clear of the compass and the readouts', () => {
    const { tape } = layout.altitude
    const { bar } = layout.distance
    expect(tape.x).toBeGreaterThan(0)
    expect(bar.x + bar.width).toBeLessThan(SIZE.width)
    expect(layout.readouts.y + layout.readouts.height).toBeLessThan(SIZE.height)
    expect(tape.y + tape.height).toBeLessThan(layout.readouts.y)
    expect(tape.y).toBeGreaterThan(layout.compass.readout.y + layout.compass.readout.height)
    expect(layout.compass.centerX - layout.compass.halfWidth).toBeGreaterThan(0)
    expect(layout.compass.centerX + layout.compass.halfWidth).toBeLessThan(SIZE.width)
  })

  it('centres the altitude readout on the tape', () => {
    const { tape, readout } = layout.altitude
    expect(readout.y + (readout.height / 2)).toBeCloseTo(tape.y + (tape.height / 2))
  })

  it('scales with the frame width', () => {
    const half = computeHudLayout({
      width: 540,
      height: 960 
    })
    expect(half.altitude.tape.width).toBeCloseTo(layout.altitude.tape.width / 2)
  })
})

describe('splitCells', () => {
  const rect = {
    x: 10,
    y: 20,
    width: 303,
    height: 50 
  }

  it('splits into equal cells separated by the gap', () => {
    const cells = splitCells(rect, 3, 1.5)
    expect(cells).toHaveLength(3)
    expect(cells[0].width).toBeCloseTo(100)
    expect(cells[1].x).toBeCloseTo(111.5)
    expect(cells[2].x + cells[2].width).toBeCloseTo(313)
  })

  it('has no cells for a count of zero', () => {
    expect(splitCells(rect, 0, 1)).toEqual([])
  })
})
