import { parseGPX } from '@we-gold/gpxjs'
import { describe, expect, it } from 'vitest'
import { GpxNoPointsError, gpxToParsedFit } from './gpxToParsedFit'

function gpxDoc(body: string, ns = 'xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"') {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1" ${ns}>${body}</gpx>`
}

function convert(xml: string) {
  const [gpx, error] = parseGPX(xml)
  if (error || !gpx) {
    throw error ?? new Error('parse failed')
  }
  return gpxToParsedFit(gpx)
}

function trkpt(lat: number, lon: number, ele: number | null, time: string | null, ext = '') {
  return `<trkpt lat="${lat}" lon="${lon}">${ele === null ? '' : `<ele>${ele}</ele>`}${time ? `<time>${time}</time>` : ''}${ext}</trkpt>`
}

describe('gpxToParsedFit', () => {
  it('converts a timed Garmin GPX with heart rate and cadence', () => {
    const ext = (hr: number, cad: number) =>
      `<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${hr}</gpxtpx:hr><gpxtpx:cad>${cad}</gpxtpx:cad></gpxtpx:TrackPointExtension></extensions>`
    const fit = convert(gpxDoc(`<trk><trkseg>
      ${trkpt(25, 121, 100, '2026-01-01T00:00:00Z', ext(100, 70))}
      ${trkpt(25.001, 121, 110, '2026-01-01T00:01:00Z', ext(120, 72))}
      ${trkpt(25.002, 121, 105, '2026-01-01T00:02:00Z', ext(140, 74))}
    </trkseg></trk>`))

    expect(fit.records).toHaveLength(3)
    const records = fit.records ?? []
    expect(records[0].distance).toBe(0)
    expect(records[2].distance).toBeCloseTo(0.2224, 3) // km
    expect(records[1].altitude).toBeCloseTo(0.11, 5) // km
    expect(records[1].enhanced_altitude).toBeCloseTo(0.11, 5)
    expect(records[1].heart_rate).toBe(120)
    expect(records[1].cadence).toBe(72)
    expect(records[1].enhanced_speed).toBeCloseTo(6.67, 1) // km/h
    expect(records[0].timestamp).toBeInstanceOf(Date)

    const session = fit.sessions?.[0]
    expect(session?.total_distance).toBeCloseTo(0.2224, 3)
    expect(session?.total_ascent).toBeCloseTo(0.01, 5)
    expect(session?.total_descent).toBeCloseTo(0.005, 5)
    expect(session?.total_timer_time).toBe(120)
    expect(session?.avg_heart_rate).toBe(120)
    expect(session?.enhanced_avg_speed).toBeCloseTo(6.67, 1)
    expect(session?.start_time).toEqual(new Date('2026-01-01T00:00:00Z'))
  })

  it('reads extensions under a different namespace prefix', () => {
    const ns = 'xmlns:ns3="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"'
    const ext = '<extensions><ns3:TrackPointExtension><ns3:hr>150</ns3:hr><ns3:cad>80</ns3:cad></ns3:TrackPointExtension></extensions>'
    const fit = convert(gpxDoc(`<trk><trkseg>
      ${trkpt(25, 121, 100, '2026-01-01T00:00:00Z', ext)}
      ${trkpt(25.001, 121, 100, '2026-01-01T00:01:00Z', ext)}
    </trkseg></trk>`, ns))

    expect(fit.records?.[0].heart_rate).toBe(150)
    expect(fit.records?.[0].cadence).toBe(80)
  })

  it('accepts a route file without timestamps and leaves time fields undefined', () => {
    const fit = convert(gpxDoc(`<trk><trkseg>
      ${trkpt(25, 121, 100, null)}
      ${trkpt(25.001, 121, 120, null)}
    </trkseg></trk>`))

    const records = fit.records ?? []
    expect(records.every(r => r.timestamp === undefined)).toBe(true)
    expect(records.every(r => r.enhanced_speed === undefined)).toBe(true)
    expect(records.every(r => r.heart_rate === undefined)).toBe(true)
    const session = fit.sessions?.[0]
    expect(session?.total_distance).toBeGreaterThan(0)
    expect(session?.total_ascent).toBeCloseTo(0.02, 5)
    expect(session?.total_timer_time).toBeUndefined()
    expect(session?.enhanced_avg_speed).toBeUndefined()
    expect(session?.avg_heart_rate).toBeUndefined()
    expect(session?.start_time).toBeUndefined()
  })

  it('merges multiple tracks with continuous cumulative distance', () => {
    const fit = convert(gpxDoc(`
      <trk><trkseg>${trkpt(25, 121, 100, null)}${trkpt(25.001, 121, 100, null)}</trkseg></trk>
      <trk><trkseg>${trkpt(25.002, 121, 100, null)}${trkpt(25.003, 121, 100, null)}</trkseg></trk>`))

    const records = fit.records ?? []
    expect(records).toHaveLength(4)
    for (let i = 1; i < records.length; i++) {
      expect(records[i].distance as number).toBeGreaterThan(records[i - 1].distance as number)
    }
    expect(fit.sessions?.[0].total_distance).toBeCloseTo(records[3].distance as number, 9)
  })

  it('falls back to route points when there are no tracks', () => {
    const fit = convert(gpxDoc('<rte><rtept lat="25" lon="121"/><rtept lat="25.001" lon="121"/></rte>'))
    expect(fit.records).toHaveLength(2)
  })

  it('throws GpxNoPointsError for an empty GPX', () => {
    const [gpx] = parseGPX(gpxDoc(''))
    expect(gpx).not.toBeNull()
    expect(() => gpxToParsedFit(gpx!)).toThrow(GpxNoPointsError)
  })
})
