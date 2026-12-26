import { beforeAll, describe, expect, it } from 'vitest'
import { getAvailableStatKeys } from '@/lib/shareVideo/statSelection'
import type { ParsedFit } from '@/model/fitParser'
import { extractShareStats, extractTrackPoints } from './extract'
import { renderShareImage } from './renderers'
import { getAvailableTemplates } from './templates'
import { SHARE_TEMPLATE_IDS, type ShareDrawOptions, type ShareRenderData } from './types'

const LABELS = {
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

const OPTIONS: ShareDrawOptions = {
  trackColor: 'gold',
  textColor: 'white',
  shadowColor: 'black',
  fonts: {
    text: 'sans-serif',
    numeric: 'sans-serif',
  },
  labels: LABELS,
  title: null,
}

function fit(session: object, record: (i: number) => object = () => ({})): ParsedFit {
  return {
    sessions: [session],
    records: [0, 1, 2].map(i => ({
      position_lat: 25 + (i * 0.01),
      position_long: 121 + (i * 0.01),
      ...record(i),
    })),
  } as unknown as ParsedFit
}

/** What a GPX with nothing but coordinates turns into: a distance, and a 0 ascent nobody measured. */
const COORDINATES_ONLY = fit({
  total_distance: 5,
  total_ascent: 0,
})

/** Canvas stub that records the drawn texts. */
function drawnTexts(templateId: typeof SHARE_TEMPLATE_IDS[number], data: ShareRenderData): string[] {
  const texts: string[] = []
  const methods: Record<string, unknown> = {
    fillText: (text: string) => texts.push(text),
    measureText: (text: string) => ({ width: text.length * 10 }),
    getTransform: () => ({ a: 1 }),
  }
  const ctx = new Proxy(methods, {
    get: (target, key: string) => target[key] ?? (() => undefined),
    set: () => true,
  })
  renderShareImage({ getContext: () => ctx } as unknown as HTMLCanvasElement, templateId, data, OPTIONS)
  return texts
}

function renderData(fitData: ParsedFit): ShareRenderData {
  return {
    stats: extractShareStats(fitData),
    trackPoints: extractTrackPoints(fitData),
    elevationSamples: [],
  }
}

beforeAll(() => {
  globalThis.Path2D ??= class {} as unknown as typeof Path2D
})

describe('missing data', () => {
  it('has no ascent, time, pace or speed with coordinates only', () => {
    const stats = extractShareStats(COORDINATES_ONLY)
    expect(stats).toMatchObject({
      ascentM: null,
      durationSec: 0,
      avgPaceSecPerKm: null,
      avgSpeedKmh: null,
    })
    expect(getAvailableStatKeys(stats)).toEqual(['distance'])
  })

  it('has no time, pace or speed without time even if the session states a speed', () => {
    const stats = extractShareStats(fit({
      total_distance: 5,
      avg_speed: 8,
    }, () => ({ altitude: 0.1 })))
    expect(stats.avgPaceSecPerKm).toBeNull()
    expect(stats.avgSpeedKmh).toBeNull()
    expect(getAvailableStatKeys(stats)).toEqual(['distance', 'maxElevation'])
  })

  it('keeps time but no ascent without elevation', () => {
    const stats = extractShareStats(fit({
      total_distance: 5,
      total_timer_time: 3600,
      total_ascent: 0,
    }))
    expect(stats.ascentM).toBeNull()
    expect(getAvailableStatKeys(stats)).toEqual(['distance', 'duration', 'pace', 'speed'])
  })

  it('keeps a measured 0 m ascent', () => {
    const stats = extractShareStats(fit({
      total_distance: 5,
      total_ascent: 0,
    }, () => ({ altitude: 0.1 })))
    expect(stats.ascentM).toBe(0)
    expect(drawnTexts('trackStats', {
      stats,
      trackPoints: [],
      elevationSamples: [],
    })).toEqual(expect.arrayContaining(['0', 'A']))
  })

  it('has no ascent when the session states none, even with altitude', () => {
    const stats = extractShareStats(fit({ total_distance: 5 }, () => ({ altitude: 0.1 })))
    expect(stats.ascentM).toBeNull()
    expect(stats.maxElevationM).toBe(100)
    expect(getAvailableStatKeys(stats)).not.toContain('ascent')
    expect(drawnTexts('trackStats', {
      stats,
      trackPoints: [],
      elevationSamples: [],
    })).not.toContain('A')
  })

  it.each([NaN, Infinity, -1])('ignores a total ascent of %s', (total) => {
    expect(extractShareStats(fit({ total_ascent: total }, () => ({ altitude: 0.1 }))).ascentM).toBeNull()
  })

  const zeroLike = /(^|\s)(\+?0|0\.00|0:00:00|--)(\s|$)/

  it.each(SHARE_TEMPLATE_IDS)('%s draws no empty value with coordinates only', (id) => {
    for (const session of [{ total_distance: 5 }, {}]) {
      const data = renderData(fit(session))
      const distance = data.stats.distanceKm > 0
      // Templates the dialog does not offer for this data are not drawn.
      if (getAvailableTemplates([id], {
        track: true,
        elevation: false,
        distance,
        stats: distance,
      }).length === 0) {
        continue
      }
      const texts = drawnTexts(id, data)
      expect(texts.filter(text => zeroLike.test(text))).toEqual([])
      expect(texts).not.toContain('A')
      expect(texts).not.toContain('T')
    }
  })
})
