import { describe, expect, it } from 'vitest'
import { getTemplateKind, WALL_TEMPLATE_ORDER } from './templates'
import { isTrailStoryTemplateId, toTrailStorySettings } from './toTrailStory'
import { createDemoTrailRoute } from '../routeFile/demoRoute'
import { getFlyoverDefaultDurationMs } from '../shareVideo/flyover/flyoverTimeline'
import { TRAIL_STORY_TEMPLATE_IDS } from '../trailStory/settings'

const { data } = createDemoTrailRoute('demo')

const SETTINGS = {
  color: {
    kind: 'preset',
    id: 'white',
  },
  showTitle: false,
  titleText: 'Morning ridge',
  statKeys: ['ascent', 'distance'],
  labelsInInterfaceLanguage: true,
  durations: {},
  cameraDistance: 'far',
  statsPlacements: {
    flyoverStats: {
      arrangement: 'column',
      positions: { column: 'bottomRight' },
    },
  },
} satisfies Parameters<typeof toTrailStorySettings>[2]

describe('isTrailStoryTemplateId', () => {
  it('matches exactly the 3D templates of the wall', () => {
    expect(WALL_TEMPLATE_ORDER.filter(isTrailStoryTemplateId).sort()).toEqual([...TRAIL_STORY_TEMPLATE_IDS].sort())
    expect(WALL_TEMPLATE_ORDER.filter(id => getTemplateKind(id) === 'video3d')).toEqual(WALL_TEMPLATE_ORDER.filter(isTrailStoryTemplateId))
  })
})

describe('toTrailStorySettings', () => {
  it('carries the settings both pages have', () => {
    expect(toTrailStorySettings('flyoverStats', data, SETTINGS)).toEqual({
      templateId: 'flyoverStats',
      trackColor: SETTINGS.color,
      showTitle: false,
      title: 'Morning ridge',
      durationMs: getFlyoverDefaultDurationMs(data.stats.distanceKm),
      cameraDistance: 'far',
      statKeys: ['ascent', 'distance'],
      statsArrangement: 'column',
      statsPosition: 'bottomRight',
      labelsInInterfaceLanguage: true,
    })
  })

  it('takes the length chosen for the shown template only', () => {
    const settings = {
      ...SETTINGS,
      durations: {
        flyover: 42_000,
        flyoverHud: 90_000,
      },
    }
    expect(toTrailStorySettings('flyover', data, settings).durationMs).toBe(42_000)
  })

  it('uses the default stats placement for a template that has no choice of it', () => {
    expect(toTrailStorySettings('flyoverHud', data, SETTINGS)).toMatchObject({
      statsArrangement: 'row',
      statsPosition: 'bottom',
    })
  })

  it('takes the template default of a placement never chosen', () => {
    expect(toTrailStorySettings('flyoverStats', data, {
      ...SETTINGS,
      statsPlacements: {},
    })).toMatchObject({
      statsArrangement: 'row',
      statsPosition: 'top',
    })
  })
})
