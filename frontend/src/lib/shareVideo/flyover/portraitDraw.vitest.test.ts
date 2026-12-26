import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createFlyoverBroadcastOverlay } from './broadcastOverlay'
import { createElevationRibbonOverlay } from './elevationRibbonOverlay'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { createFlyoverStatsOverlay } from './flyoverStatsOverlay'
import { createFlyoverHudOverlay } from './hudOverlay'
import { drawMapAttribution } from './mapAttribution'
import { makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { createDrawLog } from './overlayTestLog'
import { createFlyoverPulseOverlay } from './pulseOverlay'
import type { ShareVideoOptions } from '../types'

/**
 * The 9:16 picture must not change when other frame shapes are added: every draw call and style of each overlay is
 * folded into a hash, taken from the code as it was with 9:16 only.
 */
const OPTIONS = {
  ...OVERLAY_TEST_OPTIONS,
  statKeys: ['distance', 'ascent', 'duration', 'avgHeartRate'],
} as ShareVideoOptions

const OVERLAYS: [string, () => FlyoverOverlayFactory, Partial<ShareVideoOptions>][] = [
  ['stats row', createFlyoverStatsOverlay, {}],
  ['stats column', createFlyoverStatsOverlay, {
    statsArrangement: 'column',
    statsPosition: 'bottomRight',
  }],
  ['elevation', createElevationRibbonOverlay, {}],
  ['hud', createFlyoverHudOverlay, {}],
  ['pulse', createFlyoverPulseOverlay, {}],
  ['broadcast', createFlyoverBroadcastOverlay, {}],
]

beforeAll(() => {
  vi.stubGlobal('Path2D', class {})
})

function hashOf(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  }
  return (hash >>> 0).toString(16)
}

describe('9:16 drawing', () => {
  it.each(OVERLAYS)('is unchanged for %s', (name, create, extra) => {
    const options = {
      ...OPTIONS,
      ...extra,
    }
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true,
    })
    const overlay = create()({
      data,
      options,
      size: OVERLAY_TEST_SIZE,
      durationMs: 30_000,
    })
    const { ctx, log } = createDrawLog()
    for (const [tMs, progress] of [[0, 0], [400, 0], [12_000, 0.45], [23_500, 1], [29_900, 1]]) {
      overlay.draw(ctx, tMs, {
        progress,
        bearingDeg: 30,
        markerAlpha: 1,
      })
    }
    drawMapAttribution(ctx, 'standard', true, options, OVERLAY_TEST_SIZE)
    expect(hashOf(log.join('\n'))).toMatchSnapshot(name)
  })
})
