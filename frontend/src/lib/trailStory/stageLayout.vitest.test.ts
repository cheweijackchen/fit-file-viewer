import { describe, expect, it } from 'vitest'
import {
  computeStageLayout,
  computeVideoStage,
  MAX_STAGE_PIXELS,
  PAUSED_STAGE_SCALE,
  placeStageCanvas,
  PLAYING_STAGE_SCALE,
} from './stageLayout'

const size = {
  width: 1080,
  height: 1920,
}
const insets = {
  top: 12,
  right: 12,
  bottom: 88,
  left: 12,
}

describe('computeStageLayout', () => {
  it.each([9 / 16, 1, 16 / 9])('fits the frame in the insets and centers the stage on it (aspect %f)', (aspect) => {
    const { frame, stage } = computeStageLayout({
      width: 390,
      height: 700,
    }, insets, aspect)

    expect(frame.width / frame.height).toBeCloseTo(aspect)
    expect(frame.width).toBeLessThanOrEqual(366)
    expect(frame.height).toBeLessThanOrEqual(600)
    expect(frame.y + (frame.height / 2)).toBeCloseTo(312)
    expect(stage.x + (stage.width / 2)).toBeCloseTo(frame.x + (frame.width / 2))
    expect(stage.y + (stage.height / 2)).toBeCloseTo(312)
    // Covers the whole area.
    expect(stage.x).toBeLessThanOrEqual(0)
    expect(stage.y).toBeLessThanOrEqual(0)
    expect(stage.x + stage.width).toBeGreaterThanOrEqual(390)
    expect(stage.y + stage.height).toBeGreaterThanOrEqual(700)
  })
})

describe('computeVideoStage', () => {
  const layout = computeStageLayout({
    width: 1200,
    height: 900,
  }, insets, 9 / 16)

  it.each([
    [PAUSED_STAGE_SCALE, 648, 1152],
    [PLAYING_STAGE_SCALE, 540, 960],
  ])('draws the frame at scale %f, centered on whole pixels', (scale, width, height) => {
    const stage = computeVideoStage(layout, size, scale)!

    expect(stage.frame).toMatchObject({
      width,
      height,
    })
    expect(Number.isInteger(stage.width) && Number.isInteger(stage.frame.x)).toBe(true)
    expect((stage.frame.x * 2) + stage.frame.width).toBe(stage.width)
    expect((stage.frame.y * 2) + stage.frame.height).toBe(stage.height)
  })

  it('shrinks everything alike on very wide areas', () => {
    const stage = computeVideoStage(computeStageLayout({
      width: 5000,
      height: 900,
    }, insets, 9 / 16), size, PAUSED_STAGE_SCALE)!

    expect(stage.width * stage.height).toBeLessThanOrEqual(MAX_STAGE_PIXELS * 1.01)
    expect(stage.frame.width).toBeLessThan(648)
    expect(stage.width / stage.height).toBeCloseTo(5000 / (900 + 76), 1)
  })

  it('has nothing to draw without room for a frame', () => {
    expect(computeVideoStage(computeStageLayout({
      width: 0,
      height: 0,
    }, insets, 9 / 16), size, 0.6)).toBeNull()
  })
})

describe('placeStageCanvas', () => {
  it('lays the drawn frame on the layout frame, also after a resize', () => {
    const canvas = document.createElement('canvas')
    canvas.width = 2000
    canvas.height = 1600
    canvas.dataset.frameWidth = '500'
    placeStageCanvas(canvas, {
      frame: {
        x: 100,
        y: 50,
        width: 250,
        height: 400,
      },
      stage: {
        x: 0,
        y: 0,
        width: 450,
        height: 500,
      },
    })

    expect(canvas.style.width).toBe('1000px')
    expect(canvas.style.height).toBe('800px')
    expect(canvas.style.left).toBe('-275px')
    expect(canvas.style.top).toBe('-150px')
  })
})
