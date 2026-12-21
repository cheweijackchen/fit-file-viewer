import { describe, expect, it } from 'vitest'
import type { ParsedFit } from '@/model/fitParser'
import { calcPaceSecPerKm, extractShareStats, findMaxElevationM } from './extract'
import { fitSharedFontSize, formatShareDuration, formatSharePace } from './format'
import { evenlySpacedCenters } from './layout'
import {
  buildShareStatItems,
  COLUMN_SUPPLEMENT_PRIORITY,
  GRID_SUPPLEMENT_PRIORITY,
  pickSupplementalStat,
} from './statItems'
import { getAvailableTemplates, getTemplateSize } from './templates'
import { SHARE_TEMPLATE_IDS, type ShareLabels, type ShareStats } from './types'

const LABELS: ShareLabels = {
  distance: 'D',
  ascent: 'A',
  time: 'T',
  avgPace: 'P',
  avgSpeed: 'S',
  avgHeartRate: 'H',
  maxElevation: 'M',
  pace: 'p',
  speed: 's',
  heartRate: 'h',
}

function makeStats(overrides: Partial<ShareStats> = {}): ShareStats {
  return {
    distanceKm: 10,
    ascentM: 500,
    durationSec: 3600,
    maxElevationM: 1200,
    avgHeartRate: 140,
    avgPaceSecPerKm: 360,
    avgSpeedKmh: 10,
    activityName: 'x',
    ...overrides,
  }
}

describe('pace', () => {
  it('computes from average speed, falls back to distance/time, null otherwise', () => {
    expect(calcPaceSecPerKm(10, 5, 1000)).toBe(360)
    expect(calcPaceSecPerKm(0, 5, 1500)).toBe(300)
    expect(calcPaceSecPerKm(undefined, 0, 0)).toBeNull()
  })

  it('formats m:ss and shows -- for unknown or zero', () => {
    expect(formatSharePace(365)).toBe('6:05')
    expect(formatSharePace(null)).toBe('--')
    expect(formatSharePace(0)).toBe('--')
    expect(formatSharePace(Infinity)).toBe('--')
  })
})

describe('average speed', () => {
  const fitWith = (session: Record<string, number>) => ({
    sessions: [{
      total_distance: 10,
      total_timer_time: 7200,
      ...session 
    }],
    records: [{}],
  }) as unknown as ParsedFit

  it('prefers enhanced_avg_speed, then avg_speed', () => {
    expect(extractShareStats(fitWith({
      enhanced_avg_speed: 2.04,
      avg_speed: 3 
    })).avgSpeedKmh).toBe(2.04)
    expect(extractShareStats(fitWith({ avg_speed: 3 })).avgSpeedKmh).toBe(3)
  })

  it('derives from distance and time when the session has no speed', () => {
    expect(extractShareStats(fitWith({})).avgSpeedKmh).toBeCloseTo(5)
  })

  it('is null when speed is 0 or nothing is known', () => {
    expect(extractShareStats(fitWith({ avg_speed: 0 })).avgSpeedKmh).toBeNull()
    expect(extractShareStats({
      sessions: [{}],
      records: [{}] 
    } as unknown as ParsedFit).avgSpeedKmh).toBeNull()
  })

  it('formats with one decimal and km/h unit, omitting the item when null', () => {
    const item = buildShareStatItems(makeStats({ avgSpeedKmh: 2.04 }), LABELS).avgSpeed
    expect(item).toEqual({
      value: '2.0',
      unit: 'km/h',
      label: 'S' 
    })
    expect(buildShareStatItems(makeStats({ avgSpeedKmh: null }), LABELS).avgSpeed).toBeNull()
  })
})

describe('new stats extraction', () => {
  it('reads average heart rate, pace and max elevation', () => {
    const fit = {
      sessions: [{
        total_distance: 10,
        total_timer_time: 3600,
        enhanced_avg_speed: 10,
        avg_heart_rate: 141.6 
      }],
      records: [{ altitude: 1 }, { enhanced_altitude: 2.5 }, { altitude: 2 }],
    } as unknown as ParsedFit
    const stats = extractShareStats(fit)
    expect(stats.avgHeartRate).toBe(142)
    expect(stats.avgPaceSecPerKm).toBe(360)
    expect(stats.maxElevationM).toBe(2500)
  })

  it('returns null heart rate / elevation when missing', () => {
    const stats = extractShareStats({
      sessions: [{}],
      records: [{}] 
    } as unknown as ParsedFit)
    expect(stats.avgHeartRate).toBeNull()
    expect(stats.maxElevationM).toBeNull()
  })

  it('finds max elevation among 200k records without stack overflow', () => {
    const records = Array.from({ length: 200_000 }, (_, i) => ({ altitude: i === 123_456 ? 3.9 : 1 }))
    expect(findMaxElevationM(records)).toBe(3900)
    expect(findMaxElevationM([])).toBeNull()
  })
})

describe('supplemental stat selection', () => {
  it('prefers heart rate, then max elevation (grid only), then pace', () => {
    const full = buildShareStatItems(makeStats(), LABELS)
    expect(pickSupplementalStat(full, COLUMN_SUPPLEMENT_PRIORITY).label).toBe('H')

    const noHr = buildShareStatItems(makeStats({ avgHeartRate: null }), LABELS)
    expect(pickSupplementalStat(noHr, COLUMN_SUPPLEMENT_PRIORITY).label).toBe('P')
    expect(pickSupplementalStat(noHr, GRID_SUPPLEMENT_PRIORITY).label).toBe('M')

    const bare = buildShareStatItems(makeStats({
      avgHeartRate: null,
      maxElevationM: null,
      avgPaceSecPerKm: null 
    }), LABELS)
    expect(pickSupplementalStat(bare, GRID_SUPPLEMENT_PRIORITY).value).toBe('--')
  })
})

describe('template availability', () => {
  const ids = SHARE_TEMPLATE_IDS

  it('lists every template when all data exists', () => {
    expect(getAvailableTemplates(ids, {
      track: true,
      elevation: true,
      distance: true,
      stats: true 
    })).toHaveLength(ids.length)
  })

  it('hides track templates without GPS and elevation templates without altitude', () => {
    const noTrack = getAvailableTemplates(ids, {
      track: false,
      elevation: true,
      distance: true,
      stats: true 
    })
    expect(noTrack).toEqual(['statsColumn', 'bigNumber', 'bottomBar', 'bottomBarLandscape', 'elevation'])

    const trackOnly = getAvailableTemplates(ids, {
      track: true,
      elevation: false,
      distance: true,
      stats: true 
    })
    expect(trackOnly).not.toContain('elevation')
    expect(trackOnly).not.toContain('trackElevation')
    expect(trackOnly).toContain('trackStats')
    expect(trackOnly).toContain('trackOverlay')
  })

  it('requires GPS for trackOverlay and distance or time for bottomBar', () => {
    const none = {
      track: false,
      elevation: false,
      distance: false,
      stats: false 
    }
    expect(getAvailableTemplates(['trackOverlay', 'bottomBar'], none)).toEqual([])
    expect(getAvailableTemplates(['trackOverlay', 'bottomBar'], {
      ...none,
      track: true 
    })).toEqual(['trackOverlay'])
    expect(getAvailableTemplates(['trackOverlay', 'bottomBar'], {
      ...none,
      stats: true 
    })).toEqual(['bottomBar'])
  })

  it('returns nothing when there is no data', () => {
    expect(getAvailableTemplates(ids, {
      track: false,
      elevation: false,
      distance: false,
      stats: false 
    })).toEqual([])
  })

  it('hides bigNumber when only a duration exists (would show 0.00 km)', () => {
    const timeOnly = getAvailableTemplates(ids, {
      track: false,
      elevation: false,
      distance: false,
      stats: true 
    })
    expect(timeOnly).toEqual(['statsColumn', 'bottomBar', 'bottomBarLandscape'])
  })
})

describe('template order and canvas size', () => {
  it('lists pure track first and track + stats list second', () => {
    expect(SHARE_TEMPLATE_IDS.slice(0, 2)).toEqual(['trackOnly', 'trackStatsColumn'])
    expect(SHARE_TEMPLATE_IDS.indexOf('bottomBarLandscape')).toBe(SHARE_TEMPLATE_IDS.indexOf('bottomBar') + 1)
  })

  it('uses a 1920×1080 canvas for the landscape bar and 1080×1920 elsewhere', () => {
    expect(getTemplateSize('bottomBarLandscape')).toEqual({
      width: 1920,
      height: 1080 
    })
    SHARE_TEMPLATE_IDS.filter(id => id !== 'bottomBarLandscape').forEach((id) => {
      expect(getTemplateSize(id)).toEqual({
        width: 1080,
        height: 1920 
      })
    })
  })
})

describe('layout helpers', () => {
  it('computes evenly spaced cell centers', () => {
    expect(evenlySpacedCenters(3, 0, 900)).toEqual([150, 450, 750])
    expect(evenlySpacedCenters(2, 90, 900)).toEqual([315, 765])
  })

  it('shrinks a shared font size so double-digit-hour durations fit three columns', () => {
    const measure = (text: string, size: number) => text.length * size * 0.6
    const items = ['12.34 km', '1,234 m', formatShareDuration(45_296)]
    expect(formatShareDuration(45_296)).toBe('12:34:56')
    const size = fitSharedFontSize(items, 280, 84, 40, measure)
    items.forEach(text => expect(measure(text, size)).toBeLessThanOrEqual(280))
    expect(size).toBeLessThan(84)
  })
})
