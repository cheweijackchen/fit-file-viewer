import { getAvailableVideoTemplates, VIDEO_TEMPLATES } from './index'
import { describe, expect, it } from 'vitest'
import type { ShareRenderData } from '../../shareImage/types'
import { FLYOVER_BROADCAST_MAX_STATS } from '../flyover/constants'
import { MAX_SELECTED_STATS } from '../statSelection'

function makeData(elevationCount: number): ShareRenderData {
  return {
    stats: {
      distanceKm: 4,
      ascentM: 90,
      durationSec: 2400,
      maxElevationM: 1300,
      avgHeartRate: 95,
      avgPaceSecPerKm: 600,
      avgSpeedKmh: 6,
      activityName: 'Hike',
    },
    trackPoints: [{
      lat: 24,
      lng: 121 
    }, {
      lat: 24.01,
      lng: 121 
    }],
    elevationSamples: Array.from({ length: elevationCount }, (_, i) => ({
      distanceKm: i,
      elevationM: 1000 + i,
    })),
  }
}

describe('getAvailableVideoTemplates', () => {
  it('offers the elevation template only with an elevation profile', () => {
    expect(getAvailableVideoTemplates(makeData(0))).not.toContain('flyoverElevation')
    expect(getAvailableVideoTemplates(makeData(1))).not.toContain('flyoverElevation')
    expect(getAvailableVideoTemplates(makeData(2))).toContain('flyoverElevation')
  })

  it('keeps the other flyover templates available without elevation', () => {
    const ids = getAvailableVideoTemplates(makeData(0))
    expect(ids).toEqual(expect.arrayContaining(['flyover', 'flyoverStats', 'flyoverHud', 'flyoverPulse', 'flyoverBroadcast']))
  })
})

describe('VideoTemplate.maxStats', () => {
  it('is set only on the templates that draw the picked stats', () => {
    expect(VIDEO_TEMPLATES.routeReveal.maxStats).toBe(MAX_SELECTED_STATS)
    expect(VIDEO_TEMPLATES.routeRevealIcons.maxStats).toBe(MAX_SELECTED_STATS)
    expect(VIDEO_TEMPLATES.flyoverStats.maxStats).toBe(MAX_SELECTED_STATS)
    expect(VIDEO_TEMPLATES.flyoverBroadcast.maxStats).toBe(FLYOVER_BROADCAST_MAX_STATS)
    expect(VIDEO_TEMPLATES.flyoverBroadcast.maxStats).toBe(3)
  })

  it('is absent where the template ignores the stats picker', () => {
    for (const id of ['routeOnly', 'flyover', 'flyoverElevation', 'flyoverHud', 'flyoverPulse'] as const) {
      expect(VIDEO_TEMPLATES[id].maxStats).toBeUndefined()
    }
  })
})
