import { describe, expect, it } from 'vitest'
import { makeOverlayTestData } from '@/lib/shareVideo/flyover/overlayTestContext'
import { isTrailTemplateAvailable, resolveTrailTemplateId, TRAIL_STORY_TEMPLATE_IDS } from './settings'

const unavailableFor = (options: Parameters<typeof makeOverlayTestData>[0]) => {
  const data = makeOverlayTestData(options)
  return TRAIL_STORY_TEMPLATE_IDS.filter(id => !isTrailTemplateAvailable(id, data))
}

describe('template availability', () => {
  it('offers every template when the route has altitude and heart rate', () => {
    expect(unavailableFor({
      timeline: true,
      heartRate: true,
    })).toEqual([])
  })

  it('leaves out only the templates the route has no data for', () => {
    expect(unavailableFor({
      timeline: true,
      heartRate: false,
    })).toEqual(['flyoverPulse'])
    expect(unavailableFor({
      timeline: true,
      heartRate: true,
      elevation: false,
    })).toEqual(['flyoverElevation'])
  })

  it('falls back to the stats template when the picked one is unavailable', () => {
    const data = makeOverlayTestData({
      timeline: true,
      heartRate: false,
    })
    expect(resolveTrailTemplateId('flyoverPulse', data)).toBe('flyoverStats')
    expect(resolveTrailTemplateId('flyoverHud', data)).toBe('flyoverHud')
  })
})
