import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildMapLabels, contourMarks, labelName, type OsmFeature, englishPeakName, loadOsmFeatures } from './mapLabelData'

/** Around 雪山 (built-in peak list: 24.3853, 121.2320). */
const ROUTE = [
  {
    lat: 24.385,
    lng: 121.232,
  },
  {
    lat: 24.39,
    lng: 121.24,
  },
]

function feature(layer: OsmFeature['layer'], lat: number, lng: number, properties: Record<string, unknown>): OsmFeature {
  return {
    layer,
    lat,
    lng,
    properties,
  }
}

const XUESHAN = feature('mountain_peak', 24.3854, 121.2321, {
  class: 'peak',
  name: '雪山主峰',
  'name:en': 'Xueshan',
  ele: 3886,
})
const SMALL_PEAK = feature('mountain_peak', 24.4, 121.25, {
  class: 'peak',
  name: '小山',
  'name:en': 'Small Hill',
  ele: 3001.4,
})
const VILLAGE = feature('place', 24.395, 121.24, {
  class: 'village',
  name: '環山 Sqoyaw',
  'name:zh': '環山',
  'name:en': 'Huanshan',
})

const build = (features: OsmFeature[], options: Partial<Parameters<typeof buildMapLabels>[0]> = {}) => buildMapLabels({
  route: ROUTE,
  features,
  language: 'zh',
  peaks: true,
  places: true,
  ...options,
})

describe('labelName', () => {
  it('follows the interface language and falls back to the local name', () => {
    expect(labelName(VILLAGE.properties, 'zh')).toBe('環山')
    expect(labelName(VILLAGE.properties, 'en')).toBe('Huanshan')
    expect(labelName({ name: '無名' }, 'en')).toBe('無名')
    expect(labelName({}, 'zh')).toBeNull()
  })
})

describe('buildMapLabels', () => {
  it('shows a built-in peak once, with the OpenStreetMap English name', () => {
    const zh = build([XUESHAN]).filter(l => l.kind === 'peak' && l.elevationM === 3886)
    expect(zh.map(l => l.name)).toEqual(['雪山'])
    const en = build([XUESHAN], { language: 'en' }).filter(l => l.elevationM === 3886)
    expect(en.map(l => l.name)).toEqual(['Xueshan'])
  })

  it('adds other peaks after the built-in ones, rounding the elevation', () => {
    const peaks = build([SMALL_PEAK]).filter(l => l.kind === 'peak')
    expect(peaks[0].name).toBe('雪山')
    expect(peaks.at(-1)).toMatchObject({
      name: '小山',
      elevationM: 3001,
    })
  })

  it('leaves out what is far from the route', () => {
    const far = feature('mountain_peak', 24.6, 121.5, {
      class: 'peak',
      name: '遠山',
    })
    expect(build([far]).map(l => l.name)).not.toContain('遠山')
    expect(build([far]).map(l => l.name)).not.toContain('玉山')
  })

  it('only includes what was asked for', () => {
    expect(build([VILLAGE], { peaks: false }).map(l => l.name)).toEqual(['環山'])
    expect(build([VILLAGE], { places: false }).every(l => l.kind === 'peak')).toBe(true)
  })

  it('drops repeated points', () => {
    expect(build([VILLAGE, VILLAGE], { peaks: false })).toHaveLength(1)
  })
})

describe('contourMarks', () => {
  /** A slope rising to the east: 3000 m at 121.232, +1000 m per 0.01 degrees. */
  const slope = (lng: number) => 3000 + ((lng - 121.232) * 100_000)

  it('writes the levels on their lines, spread out around the route', () => {
    const marks = contourMarks(ROUTE, slope, 200)
    expect(marks.length).toBeGreaterThan(3)
    for (const mark of marks) {
      expect(mark.elevationM! % 200).toBe(0)
      expect(slope(mark.lng)).toBeCloseTo(mark.elevationM!, 0)
    }
  })

  it('has nothing to write on flat ground', () => {
    expect(contourMarks(ROUTE, () => 3050, 200)).toEqual([])
  })
})

describe('englishPeakName', () => {
  const peak = (properties: Record<string, unknown>): OsmFeature => ({
    layer: 'mountain_peak',
    lng: 120.9572,
    lat: 23.47,
    properties: {
      class: 'peak',
      ...properties,
    },
  })

  it('takes the English name of the OSM point at the summit', () => {
    expect(englishPeakName('P001', [peak({ 'name:en': 'Yushan' })])).toBe('Yushan')
  })

  it('has none without loaded names or without a match', () => {
    expect(englishPeakName('P001', [])).toBeNull()
    expect(englishPeakName('P002', [peak({ 'name:en': 'Yushan' })])).toBeNull()
  })
})

describe('loadOsmFeatures tile budget', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubFetch() {
    const fetch = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => ({ tiles: ['https://tiles.test/{z}/{x}/{y}'] }),
      arrayBuffer: async () => new ArrayBuffer(0),
      url,
    }))
    vi.stubGlobal('fetch', fetch)
    const tiles = () => fetch.mock.calls.map(([url]) => url).filter(url => url.startsWith('https://tiles.test/'))
    return tiles
  }

  it('asks for no tiles for a route too wide for the budget', async () => {
    const tiles = stubFetch()
    expect(await loadOsmFeatures([{
      lat: -60,
      lng: -170,
    }, {
      lat: 60,
      lng: 170,
    }])).toEqual([])
    expect(tiles()).toHaveLength(0)
  })

  it('still loads an ordinary route at full detail', async () => {
    const tiles = stubFetch()
    await loadOsmFeatures(ROUTE)
    expect(tiles().length).toBeGreaterThan(0)
    expect(tiles().length).toBeLessThanOrEqual(48)
    expect(tiles().every(url => url.startsWith('https://tiles.test/12/'))).toBe(true)
  })
})
