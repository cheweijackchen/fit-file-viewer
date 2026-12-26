import { describe, expect, it } from 'vitest'
import { filterTemplates, getTemplateKind, getWallTemplates, resolveVideoTextColor, WALL_TEMPLATE_ORDER } from './templates'
import { createDemoTrailRoute } from '../routeFile/demoRoute'
import { SHARE_TEMPLATE_IDS, type ShareRenderData } from '../shareImage/types'
import { SHARE_VIDEO_TEMPLATE_IDS } from '../shareVideo/types'

const demo = createDemoTrailRoute('demo').data

function withHeartRate(data: ShareRenderData): ShareRenderData {
  return {
    ...data,
    timeline: data.timeline?.map(point => ({
      ...point,
      heartRate: 130,
    })),
  }
}

describe('getWallTemplates', () => {
  it('lists every image and video template exactly once', () => {
    expect([...WALL_TEMPLATE_ORDER].sort()).toEqual([...SHARE_TEMPLATE_IDS, ...SHARE_VIDEO_TEMPLATE_IDS].sort())
  })

  it('hides nothing for a complete activity', () => {
    const { templateIds, hidden } = getWallTemplates(withHeartRate(demo))
    expect(templateIds).toHaveLength(20)
    expect(hidden).toEqual({
      count: 0,
      reasons: [],
    })
  })

  it('leaves out the pulse template without heart rate', () => {
    const { templateIds, hidden } = getWallTemplates(demo)
    expect(templateIds).not.toContain('flyoverPulse')
    expect(hidden).toEqual({
      count: 1,
      reasons: ['heartRate'],
    })
  })

  it('leaves out the elevation templates without elevation', () => {
    const { templateIds, hidden } = getWallTemplates({
      ...withHeartRate(demo),
      elevationSamples: [],
    })
    expect(templateIds).not.toContain('elevation')
    expect(templateIds).not.toContain('trackElevation')
    expect(templateIds).not.toContain('flyoverElevation')
    expect(hidden).toEqual({
      count: 3,
      reasons: ['elevation'],
    })
  })
})

describe('filterTemplates', () => {
  it.each([['all', 20], ['image', 11], ['video', 9]] as const)('keeps the %s templates', (filter, count) => {
    expect(filterTemplates(WALL_TEMPLATE_ORDER, filter)).toHaveLength(count)
  })
})

describe('getTemplateKind', () => {
  it('tells images, 2D videos and 3D videos apart', () => {
    expect(getTemplateKind('trackStats')).toBe('image')
    expect(getTemplateKind('routeReveal')).toBe('video')
    expect(getTemplateKind('flyover')).toBe('video3d')
  })
})

describe('resolveVideoTextColor', () => {
  it('follows the background, and the choice only over a photo', () => {
    expect(resolveVideoTextColor('light', 'white')).toBe('black')
    expect(resolveVideoTextColor('dark', 'black')).toBe('white')
    expect(resolveVideoTextColor('image', 'black')).toBe('black')
  })
})
