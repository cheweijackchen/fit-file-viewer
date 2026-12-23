import { describe, expect, it } from 'vitest'
import { BROADCAST_BOTTOM } from './broadcastOverlay'
import { planRibbonLayout } from './elevationRibbonMath'
import { planOverlay } from './flyoverStatsLayout'
import { createFlyoverStatsState } from './flyoverStatsState'
import { computeHudLayout } from './hudLayout'
import { drawMapAttribution, MAP_ATTRIBUTION_RESERVE, mapAttributionLines, planMapAttribution } from './mapAttribution'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { planPulseLayout } from './pulseLayout'
import { STATS_LAYOUTS } from '../statsPosition'
import type { ShareVideoOptions, StatsArrangement } from '../types'

const size = OVERLAY_TEST_SIZE

describe('mapAttributionLines', () => {
  it('credits the imagery, and the terrain only when it is drawn', () => {
    const [imagery, terrain] = mapAttributionLines('satellite', true)
    expect(imagery).toContain('Powered by Esri')
    expect(imagery).toContain('Vantor')
    expect(terrain).toBe('Terrain: Mapzen, USGS')
    expect(mapAttributionLines('satellite', false)).toEqual([imagery])
  })

  it('credits OpenStreetMap, not Esri, on the standard map', () => {
    const [imagery] = mapAttributionLines('standard', false)
    expect(imagery).toContain('© OpenStreetMap contributors')
    expect(imagery).toContain('OpenMapTiles')
    expect(imagery).not.toContain('Esri')
  })
})

describe('drawMapAttribution', () => {
  it('draws every line inside the reserved strip at the bottom', () => {
    const recording = createRecordingContext()
    const lines = mapAttributionLines('satellite', true)
    drawMapAttribution(recording.ctx, 'satellite', true, OVERLAY_TEST_OPTIONS, size)

    expect(recording.texts()).toEqual(lines)
    const plan = planMapAttribution(size, lines.length)
    expect(plan.top).toBeGreaterThanOrEqual(size.height - MAP_ATTRIBUTION_RESERVE)
    for (const call of recording.calls.filter(c => c.name === 'fillText')) {
      const middle = call.args[2] as number
      expect(middle - (plan.fontSize / 2)).toBeGreaterThanOrEqual(plan.top)
      expect(middle + (plan.fontSize / 2)).toBeLessThanOrEqual(size.height)
    }
  })
})

describe('the standard map backdrop', () => {
  it('is drawn behind the credits, down to the bottom edge, and not over satellite imagery', () => {
    const backdrop = (baseMap: 'satellite' | 'standard') => {
      const recording = createRecordingContext()
      drawMapAttribution(recording.ctx, baseMap, false, OVERLAY_TEST_OPTIONS, size)
      return recording.calls.find(c => c.name === 'fillRect')?.args as number[] | undefined
    }
    const rect = backdrop('standard')
    expect(rect && rect[1] + rect[3]).toBe(size.height)
    expect(backdrop('satellite')).toBeUndefined()
  })
})

/** The lowest thing each template draws (its title and top elements are far away); the bare flyover draws nothing. */
describe('the attribution overlaps no template', () => {
  const { top } = planMapAttribution(size, 2)

  it('flyoverHud: below the readouts', () => {
    const { readouts } = computeHudLayout(size)
    expect(readouts.y + readouts.height).toBeLessThanOrEqual(top)
  })

  it('flyoverElevation: below the profile card', () => {
    const { card } = planRibbonLayout(size, true)
    expect(card.y + card.height).toBeLessThanOrEqual(top)
  })

  it('flyoverPulse: below the trace and the zone bar', () => {
    const { ecg, zones } = planPulseLayout(size)
    expect(ecg.baselineY + ecg.trough + ecg.glowRadius).toBeLessThanOrEqual(top)
    expect(zones.bottom).toBeLessThanOrEqual(top)
  })

  it('flyoverBroadcast: below the stats bar', () => {
    expect(size.height - (BROADCAST_BOTTOM * size.width / 405)).toBeLessThanOrEqual(top)
  })

  const placements = Object.entries(STATS_LAYOUTS).flatMap(([layout, positions]) => (
    positions.map(position => [layout as StatsArrangement, position] as const)
  ))

  it.each(placements)('flyoverStats %s %s: below the stats, even dragged all the way down', (layout, position) => {
    const options = {
      ...OVERLAY_TEST_OPTIONS,
      statsOffset: {
        x: 0,
        y: 5000,
      },
    } as ShareVideoOptions
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: true,
    })
    const plan = planOverlay({
      ctx: createRecordingContext().ctx,
      layout,
      position,
      options,
      size,
      state: createFlyoverStatsState(data, options, 30_000),
    })
    expect(plan.stats.length).toBeGreaterThan(0)
    for (const stat of plan.stats) {
      expect(stat.valueBaseline).toBeLessThanOrEqual(top)
    }
  })
})

describe('mapAttributionLines with names', () => {
  it('credits OpenStreetMap over imagery, within two lines', () => {
    const lines = mapAttributionLines('satellite', true, true)
    expect(lines).toHaveLength(2)
    expect(lines[1]).toContain('OpenStreetMap')
    expect(mapAttributionLines('satellite', false, true)[1]).toContain('OpenStreetMap')
    expect(mapAttributionLines('standard', true, true)).toEqual(mapAttributionLines('standard', true))
  })
})
