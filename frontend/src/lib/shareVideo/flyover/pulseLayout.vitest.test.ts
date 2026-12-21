import { describe, expect, it } from 'vitest'
import { planPulseLayout } from './pulseLayout'

describe('planPulseLayout', () => {
  const layout = planPulseLayout({
    width: 1080,
    height: 1920 
  })

  it('scales the 405-wide design to the frame', () => {
    expect(layout.scale).toBeCloseTo(1080 / 405, 6)
    expect(layout.title.x).toBeCloseTo(58.67, 1)
    expect(layout.value.size).toBeCloseTo(170.67, 1)
  })

  it('keeps everything inside the frame', () => {
    expect(layout.zones.x + (5 * layout.zones.cellWidth) + (4 * layout.zones.gap)).toBeCloseTo(1080 - layout.zones.x, 3)
    expect(layout.ecg.endX).toBeLessThan(1080)
    expect(layout.ecg.baselineY - layout.ecg.peak).toBeGreaterThan(layout.zones.bottom)
    expect(layout.ecg.baselineY + layout.ecg.trough).toBeLessThan(1920)
  })

  it('stacks the trace under the zone bar under the reading', () => {
    expect(layout.value.baseline).toBeLessThan(layout.zones.bottom - layout.zones.activeHeight)
    expect(layout.zones.bottom).toBeLessThan(layout.ecg.baselineY - layout.ecg.peak)
    expect(layout.scrimTop).toBeLessThan(layout.value.baseline - layout.value.size)
  })

  it('follows the frame height from the bottom', () => {
    const shorter = planPulseLayout({
      width: 1080,
      height: 1800 
    })
    expect(layout.zones.bottom - shorter.zones.bottom).toBeCloseTo(120, 3)
    expect(shorter.title.baseline).toBe(layout.title.baseline)
  })
})
