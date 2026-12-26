import { describe, expect, it, vi } from 'vitest'
import { MAX_FILE_SIZE_IN_BYTES } from '@/constants/fitData'
import { createDemoTrailRoute } from './demoRoute'
import { loadTrailRoute } from './loadRoute'

const gpx = (points: string) => `<?xml version="1.0"?><gpx version="1.1" creator="t"><trk><trkseg>${points}</trkseg></trk></gpx>`
const point = (lat: number, lon: number) => `<trkpt lat="${lat}" lon="${lon}"><ele>100</ele></trkpt>`
const file = (content: BlobPart, name: string) => {
  const result = new File([content], name)
  // jsdom's File lacks text() / arrayBuffer().
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content as Uint8Array
  return Object.assign(result, {
    text: async () => new TextDecoder().decode(bytes),
    arrayBuffer: async () => bytes.slice().buffer,
  })
}
const code = (input: File) => loadTrailRoute(input).then(() => 'loaded', (error: { code: string; }) => error.code)

describe('loadTrailRoute', () => {
  it('loads a GPX track', async () => {
    const route = await loadTrailRoute(file(gpx(point(24, 121) + point(24.01, 121)), 'ridge.gpx'))
    expect(route.name).toBe('ridge')
    expect(route.data.trackPoints).toHaveLength(2)
  })

  it('refuses other extensions', async () => {
    expect(await code(file('x', 'a.kml'))).toBe('unsupported-format')
  })

  it('accepts a file of exactly 20 MB', async () => {
    expect(MAX_FILE_SIZE_IN_BYTES).toBe(20 * 1024 * 1024)
    const track = gpx(point(24, 121) + point(24.01, 121))
    const padded = track + ' '.repeat(MAX_FILE_SIZE_IN_BYTES - track.length)
    expect(await code(file(padded, 'a.gpx'))).toBe('loaded')
  })

  it('refuses oversized files', async () => {
    expect(await code(file(new Uint8Array(MAX_FILE_SIZE_IN_BYTES + 1), 'a.fit'))).toBe('too-large')
  })

  it('reports broken files', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await code(file('<gpx><trk>', 'a.gpx'))).toBe('parse-failed')
    expect(await code(file('not a fit file', 'a.fit'))).toMatch(/parse-failed|no-track/)
    expect(await code(file('not a zip', 'a.zip'))).toBe('parse-failed')
    vi.restoreAllMocks()
  })

  it('refuses files without a usable track', async () => {
    expect(await code(file(gpx(''), 'a.gpx'))).toBe('no-track')
    expect(await code(file(gpx(point(24, 121)), 'a.gpx'))).toBe('no-track')
    expect(await code(file(gpx(point(24, 121) + point(24, 121)), 'a.gpx'))).toBe('no-track')
  })
})

describe('createDemoTrailRoute', () => {
  it('has a track, altitude and stats', () => {
    const { name, data } = createDemoTrailRoute('Demo')
    expect(name).toBe('Demo')
    expect(data.trackPoints.length).toBeGreaterThan(100)
    expect(data.stats.maxElevationM).toBe(3422)
    expect(data.stats.ascentM).toBeGreaterThan(400)
    expect(data.stats.distanceKm).toBeGreaterThan(1)
  })
})
