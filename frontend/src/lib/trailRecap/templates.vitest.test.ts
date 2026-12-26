import { describe, expect, it } from 'vitest'
import { filterTemplates, getNeighbours, getStepTemplates, getTemplateKind, getWallTemplates, groupTemplates, resolveVideoTextColor, WALL_TEMPLATE_ORDER } from './templates'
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

describe('getWallTemplates without distance', () => {
  const noDistance: ShareRenderData = {
    ...withHeartRate(demo),
    stats: {
      ...demo.stats,
      distanceKm: 0,
    },
    elevationSamples: [],
  }

  it('does not blame elevation for templates left out for the missing distance', () => {
    // The altitude is there (maxElevationM); only the profile over distance cannot be built.
    const { hidden } = getWallTemplates(noDistance)
    expect(hidden.count).toBeGreaterThan(0)
    expect(hidden.reasons).toEqual([])
  })

  it('gives no specific reason when the distance is one of several', () => {
    const { templateIds, hidden } = getWallTemplates({
      ...noDistance,
      timeline: demo.timeline,
      stats: {
        ...noDistance.stats,
        maxElevationM: null,
      },
    })
    expect(templateIds).not.toContain('bigNumber')
    expect(hidden.reasons).toEqual([])
  })
})

describe('filterTemplates', () => {
  it.each([['all', 20], ['image', 11], ['video', 9]] as const)('keeps the %s templates', (filter, count) => {
    expect(filterTemplates(WALL_TEMPLATE_ORDER, filter)).toHaveLength(count)
  })
})

describe('groupTemplates', () => {
  it('puts every template into the group of its kind, in the order of the wall', () => {
    const groups = groupTemplates(WALL_TEMPLATE_ORDER)
    expect(groups.map(({ kind }) => kind)).toEqual(['video3d', 'video', 'image'])
    expect(groups.flatMap(({ ids }) => ids)).toEqual(WALL_TEMPLATE_ORDER)
    expect(groups.every(({ kind, ids }) => ids.every(id => getTemplateKind(id) === kind))).toBe(true)
  })

  it('leaves out empty groups', () => {
    expect(groupTemplates(filterTemplates(WALL_TEMPLATE_ORDER, 'video')).map(({ kind }) => kind)).toEqual(['video3d', 'video'])
    expect(groupTemplates(['trackOnly'])).toEqual([{
      kind: 'image',
      ids: ['trackOnly'],
    }])
    expect(groupTemplates([])).toEqual([])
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

describe('stepping through the templates', () => {
  const ids = [...WALL_TEMPLATE_ORDER]

  it('follows the filtered wall', () => {
    expect(getStepTemplates(ids, 'video', 'flyover')).toEqual(filterTemplates(ids, 'video'))
  })

  it('steps through all of them when the shown one is filtered out', () => {
    expect(getStepTemplates(ids, 'video', 'trackStats')).toEqual(ids)
  })

  it('has no neighbour beyond either end', () => {
    expect(getNeighbours(ids, ids[0])).toEqual({
      index: 0,
      previous: undefined,
      next: ids[1],
    })
    expect(getNeighbours(ids, ids[ids.length - 1]).next).toBeUndefined()
    expect(getNeighbours(['flyover'], 'trackStats')).toEqual({
      index: -1,
      previous: undefined,
      next: undefined,
    })
  })
})
