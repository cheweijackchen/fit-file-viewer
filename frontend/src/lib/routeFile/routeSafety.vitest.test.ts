import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { TrailRoute } from './buildRoute'
import { loadTrailRoute } from './loadRoute'
import { parseTrailGpx } from './parseGpx'

const TIME_LIMIT_MS = 1000
const BASE_TIME = 1e9

const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]
const semicircles = (deg: number) => u32(Math.round((deg * (2 ** 31)) / 180))
type FieldSpec = [number, number, number]
const definition = (local: number, global: number, fields: FieldSpec[], developer?: FieldSpec[]) => [
  (developer ? 0x60 : 0x40) | local, 0, 0, global & 255, global >> 8, fields.length, ...fields.flat(),
  ...(developer ? [developer.length, ...developer.flat()] : []),
]
const RECORD_FIELDS: FieldSpec[] = [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85]]
const record = (t: number, lat: number, lng: number, local = 0) => [local, ...u32(BASE_TIME + t), ...semicircles(lat), ...semicircles(lng)]
const track = (count: number) => Array.from({ length: count }, (_, i) => record(i, 24 + (i * 1e-4), 121)).flat()

function fit(body: number[], declared = body.length, headerSize = 14): Uint8Array {
  const bytes = new Uint8Array(headerSize + body.length + 2)
  bytes.set([headerSize, 16, 0, 0, ...u32(declared), ...[...'.FIT'].map(c => c.charCodeAt(0))])
  bytes.set(body, headerSize)
  return bytes
}

const gpx = (body: string) => `<?xml version="1.0"?><gpx version="1.1" creator="t">${body}</gpx>`
const trk = (points: string) => `<trk><trkseg>${points}</trkseg></trk>`
const point = (lat: number, lon: number, inner = '') => `<trkpt lat="${lat}" lon="${lon}">${inner}</trkpt>`
const twoPoints = point(24, 121) + point(24.01, 121)

function file(content: string | Uint8Array, name: string): File {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
  return {
    name,
    size: bytes.length,
    text: async () => new TextDecoder().decode(bytes),
    arrayBuffer: async () => bytes.slice().buffer,
  } as File
}

const load = (content: string | Uint8Array, name: string): Promise<TrailRoute> => loadTrailRoute(file(content, name))

async function refusal(content: string | Uint8Array, name: string): Promise<string> {
  const started = performance.now()
  const result = await load(content, name).then(() => 'loaded', (error: { code: string; }) => error.code)
  expect(performance.now() - started).toBeLessThan(TIME_LIMIT_MS)
  return result
}

beforeAll(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterAll(() => {
  vi.restoreAllMocks()
})

describe('FIT structure checks', () => {
  const valid = [...definition(0, 20, RECORD_FIELDS), ...track(10)]

  it('refuses a header declaring more data than the file holds', async () => {
    expect(await refusal(fit(definition(0, 20, []), 0x7fffffff), 'a.fit')).toBe('parse-failed')
  })

  it('refuses a truncated file', async () => {
    expect(await refusal(fit(valid.slice(0, -13 * 5), valid.length), 'a.fit')).toBe('parse-failed')
  })

  it('refuses a bad header size or a missing marker', async () => {
    const badSize = fit(valid)
    badSize[0] = 13
    const badMarker = fit(valid)
    badMarker[8] = 0
    expect(await refusal(badSize, 'a.fit')).toBe('parse-failed')
    expect(await refusal(badMarker, 'a.fit')).toBe('parse-failed')
  })

  it('accepts 12 byte headers and chained files', async () => {
    const chained = new Uint8Array([...fit(valid), ...fit(valid)])
    expect((await load(fit(valid, valid.length, 12), 'a.fit')).data.trackPoints).toHaveLength(10)
    expect((await load(chained, 'a.fit')).data.trackPoints).toHaveLength(10)
  })

  it('refuses size 0 fields', async () => {
    const fields = Array.from({ length: 255 }, (_, i): FieldSpec => [i, 0, 0x86])
    const body = [...definition(0, 18, fields), ...new Array<number>(4000).fill(0)]
    expect(await refusal(fit(body), 'a.fit')).toBe('parse-failed')
  })

  it('refuses data for an undefined local message', async () => {
    expect(await refusal(fit([...valid, ...record(20, 24, 121, 3)]), 'a.fit')).toBe('parse-failed')
  })

  it('refuses messages running past the declared data', async () => {
    expect(await refusal(fit([...valid, ...record(20, 24, 121).slice(0, 5)]), 'a.fit')).toBe('parse-failed')
    expect(await refusal(fit([...valid, 0x41, 0, 0, 20, 0, 200]), 'a.fit')).toBe('parse-failed')
  })

  it('refuses developer fields without a description', async () => {
    const body = [...definition(0, 20, RECORD_FIELDS, [[0, 4, 0]]), ...record(0, 24, 121), 0, 0, 0, 0]
    expect(await refusal(fit(body), 'a.fit')).toBe('parse-failed')
  })

  it('accepts described developer fields and compressed timestamp headers', async () => {
    const description = [...definition(1, 206, [[0, 1, 2], [1, 1, 2], [2, 1, 2]]), 1, 0, 7, 0x84]
    const developer = [...definition(0, 20, RECORD_FIELDS, [[7, 2, 0]]),
      ...record(0, 24, 121), 1, 0, ...record(1, 24.01, 121), 1, 0]
    const compressed = [...definition(2, 20, RECORD_FIELDS), 0xc0, ...record(2, 24.02, 121).slice(1)]
    const route = await load(fit([...description, ...developer, ...compressed]), 'a.fit')
    expect(route.data.trackPoints).toHaveLength(3)
  })
})

describe('coordinate, altitude and time cleanup', () => {
  it('drops (0, 0) points and keeps the timeline aligned', async () => {
    const body = [...definition(0, 20, RECORD_FIELDS), ...record(0, 24, 121), ...record(1, 0, 0), ...record(2, 24.01, 121)]
    const { data } = await load(fit(body), 'a.fit')
    expect(data.trackPoints.map(p => p.lat)).not.toContain(0)
    expect(data.timeline).toHaveLength(data.trackPoints.length)
    expect(data.timeline!.map(p => p.elapsedSec)).toEqual([0, 2])
  })

  it('reports no-track when only (0, 0) and one real point remain', async () => {
    const body = [...definition(0, 20, RECORD_FIELDS), ...record(0, 24, 121), ...record(1, 0, 0)]
    expect(await refusal(fit(body), 'a.fit')).toBe('no-track')
  })

  it('treats implausible altitude as missing', async () => {
    const fields: FieldSpec[] = [...RECORD_FIELDS, [78, 4, 0x86]]
    const altitude = (m: number) => u32((m + 500) * 5)
    const body = [...definition(0, 20, fields),
      ...record(0, 24, 121), ...altitude(100), ...record(1, 24.01, 121), ...altitude(500000)]
    const { data } = await load(fit(body), 'a.fit')
    expect(data.stats.maxElevationM).toBe(100)
    expect(data.timeline![1].altitudeM).toBeNull()
    expect(data.elevationSamples.every(s => s.elevationM <= 9000)).toBe(true)
  })

  it('treats implausible timestamps as missing', async () => {
    const source = gpx(trk(point(24, 121, '<time>0001-01-01T00:00:00Z</time>')
      + point(24.01, 121, '<time>+275000-01-01T00:00:00Z</time>')))
    const { data } = await load(source, 'a.gpx')
    expect(data.stats.durationSec).toBe(0)
    expect(data.timeline!.map(p => p.elapsedSec)).toEqual([null, null])
  })
})

describe('GPX structure checks', () => {
  it('refuses nested tracks, routes and points before the heavy work', async () => {
    const nestedTracks = gpx('<trk>'.repeat(300) + point(24, 121).repeat(500) + point(24.1, 121) + '</trk>'.repeat(300))
    expect(await refusal(nestedTracks, 'a.gpx')).toBe('parse-failed')
    expect(await refusal(gpx('<rte><rte><rtept lat="24" lon="121"/></rte></rte>'), 'a.gpx')).toBe('parse-failed')
    expect(await refusal(gpx(trk(point(24, 121, point(24, 121)))), 'a.gpx')).toBe('parse-failed')
    expect(await refusal(gpx('<wpt lat="1" lon="1"><wpt lat="1" lon="1"/></wpt>'), 'a.gpx')).toBe('parse-failed')
  })

  it('refuses more points than the limit', () => {
    expect(() => parseTrailGpx(gpx(trk(twoPoints + point(24.02, 121))), 2)).toThrow(expect.objectContaining({ code: 'too-many-points' }))
    expect(parseTrailGpx(gpx(trk(twoPoints)), 2).tracks[0].points).toHaveLength(2)
  })

  it('accepts several tracks, segments and namespaced elements', async () => {
    const source = gpx(`${trk(twoPoints)}<trk><trkseg>${twoPoints}</trkseg><trkseg>${twoPoints}</trkseg></trk>`)
    expect((await load(source, 'a.gpx')).data.trackPoints).toHaveLength(6)
  })
})

describe('GPX time elements', () => {
  const DEPTH = 2000
  const NESTED = `${'<time>'.repeat(DEPTH)}${'x'.repeat(2_000_000)}${'</time>'.repeat(DEPTH)}`

  it('handles deeply nested time elements in linear time', () => {
    const source = gpx(trk(point(24, 121, NESTED) + point(24.01, 121)))
    const nodeRead = vi.spyOn(Node.prototype, 'textContent', 'get')
    const started = performance.now()
    const parsed = parseTrailGpx(source)
    expect(performance.now() - started).toBeLessThan(20_000)
    // Reading a nested element once per level would be thousands of reads of the whole text.
    expect(nodeRead.mock.calls.length).toBeLessThan(100)
    expect(parsed.tracks[0].points.every(p => !p.time)).toBe(true)
    nodeRead.mockRestore()
  }, 60_000)

  it('treats a time with child elements or an overlong text as missing', () => {
    const source = gpx(trk(
      point(24, 121, '<time><a>2026-01-01T00:00:00Z</a></time>')
      + point(24.01, 121, `<time>2026-01-01T00:00:00Z${' '.repeat(5)}${'0'.repeat(100)}</time>`),
    ))
    expect(parseTrailGpx(source).tracks[0].points.every(p => !p.time)).toBe(true)
  })

  it('keeps ordinary times, and Garmin extensions', () => {
    const source = `<?xml version="1.0"?><gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1" xmlns:x="urn:x">${trk(
      point(24, 121, '<time>2026-01-01T00:00:00.000+08:00</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>120</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>')
      + point(24.01, 121, '<x:time><![CDATA[2026-01-01T00:00:10Z]]></x:time>') + point(24.02, 121, '<time>2026-01-01T00:00:20Z</time>'),
    )}</gpx>`
    const [first, , last] = parseTrailGpx(source).tracks[0].points
    expect(first.time).toEqual(new Date('2025-12-31T16:00:00Z'))
    expect(first.extensions).toEqual({ 'gpxtpx:TrackPointExtension': { 'gpxtpx:hr': 120 } })
    expect(last.time).toEqual(new Date('2026-01-01T00:00:20Z'))
  })
})

describe('route name', () => {
  const nameOf = async (name: string) => (await load(gpx(trk(twoPoints)), name)).name

  it('removes control and bidirectional characters', async () => {
    expect(await nameOf('a\u202eb\nc\u2066d\u0000e\u200f.gpx')).toBe('abcde')
  })

  it('truncates without splitting surrogate pairs', async () => {
    const name = await nameOf(`a${'\u{1F3D4}'.repeat(200)}.gpx`)
    expect(Array.from(name)).toHaveLength(100)
    expect(name.isWellFormed()).toBe(true)
  })

  it('falls back when nothing is left', async () => {
    const route = await load(gpx(trk(twoPoints)), '\u202e\u0007.gpx')
    expect(route.name).toBe('trail')
    expect(route.data.stats.activityName).toBe('trail')
  })
})
