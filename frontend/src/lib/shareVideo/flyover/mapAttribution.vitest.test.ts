import { describe, expect, it } from 'vitest'
import { BROADCAST_BOTTOM } from './broadcastOverlay'
import { planRibbonLayout } from './elevationRibbonMath'
import { planOverlay } from './flyoverStatsLayout'
import { createFlyoverStatsState } from './flyoverStatsState'
import { computeHudLayout } from './hudLayout'
import { drawMapAttribution, MAP_ATTRIBUTION_RESERVE, mapAttributionText, planMapAttribution } from './mapAttribution'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { planPulseLayout } from './pulseLayout'
import { STATS_LAYOUTS } from '../statsPosition'
import type { ShareVideoOptions, StatsArrangement } from '../types'

const size = OVERLAY_TEST_SIZE

describe('mapAttributionText', () => {
  it('credits only the data the satellite video uses', () => {
    expect(mapAttributionText('satellite', false)).toBe('Esri, Vantor, Earthstar Geographics')
    expect(mapAttributionText('satellite', true)).toBe('Esri, Vantor, Earthstar Geographics · Mapzen, USGS')
    expect(mapAttributionText('satellite', false, true)).toBe('Esri, Vantor, Earthstar Geographics · © OpenStreetMap · © OpenMapTiles')
    expect(mapAttributionText('satellite', true, true)).toBe('Esri, Vantor, Earthstar Geographics · © OpenStreetMap · © OpenMapTiles · Mapzen, USGS')
  })

  it('credits OpenStreetMap once, and not Esri, on the standard map', () => {
    expect(mapAttributionText('standard', false)).toBe('© OpenStreetMap · © OpenMapTiles')
    expect(mapAttributionText('standard', true, true)).toBe('© OpenStreetMap · © OpenMapTiles · Mapzen, USGS')
  })
})

describe('drawMapAttribution', () => {
  it('draws one line inside the reserved strip at the bottom', () => {
    const recording = createRecordingContext()
    drawMapAttribution(recording.ctx, 'satellite', true, OVERLAY_TEST_OPTIONS, size)

    expect(recording.texts()).toEqual([mapAttributionText('satellite', true)])
    const plan = planMapAttribution(size)
    expect(plan.top).toBeGreaterThanOrEqual(size.height - MAP_ATTRIBUTION_RESERVE)
    expect(plan.middle - (plan.fontSize / 2)).toBeGreaterThanOrEqual(plan.top)
    expect(plan.middle + (plan.fontSize / 2)).toBeLessThanOrEqual(size.height)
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
  const { top } = planMapAttribution(size)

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
