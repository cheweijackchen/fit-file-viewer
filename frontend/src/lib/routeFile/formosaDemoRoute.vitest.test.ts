import { describe, expect, it } from 'vitest'
import { getWallTemplates } from '@/lib/trailRecap/templates'
import { loadFormosaDemoRoute } from './formosaDemoRoute'
import asset from './formosaTrail40k.json'

describe('loadFormosaDemoRoute', () => {
  it('has the name and stats of the recording', async () => {
    const { name, data } = await loadFormosaDemoRoute('Demo')
    expect(name).toBe('Demo')
    expect(data.stats.activityName).toBe('Demo')
    expect(data.stats.distanceKm).toBeCloseTo(40.1, 1)
    expect(data.stats.ascentM).toBe(2460)
    expect(data.stats.avgHeartRate).toBe(168)
  })

  it('has a timeline with heart rate aligned with the track', async () => {
    const { data } = await loadFormosaDemoRoute('Demo')
    expect(data.timeline).toHaveLength(data.trackPoints.length)
    expect(data.timeline?.every(point => point.heartRate !== null && point.heartRate > 0)).toBe(true)
  })

  it('has a duration, pace and timeline that agree after shortening the rest stops', async () => {
    const { data } = await loadFormosaDemoRoute('Demo')
    const { durationSec, distanceKm, avgPaceSecPerKm } = data.stats
    const elapsed = (data.timeline ?? []).map(point => point.elapsedSec ?? NaN)
    expect(durationSec).toBe(27044)
    expect(Math.abs(durationSec - elapsed[elapsed.length - 1])).toBeLessThanOrEqual(1)
    expect(avgPaceSecPerKm).toBeCloseTo(durationSec / distanceKm, 0)
    expect(elapsed.every((value, i) => i === 0 || value >= elapsed[i - 1])).toBe(true)
  })

  it('offers the heart rate template', async () => {
    const { data } = await loadFormosaDemoRoute('Demo')
    expect(getWallTemplates(data).templateIds).toContain('flyoverPulse')
  })

  // The file ships to browsers: a new key or column could carry personal data.
  it('ships only the allowed fields', () => {
    expect(Object.keys(asset).sort()).toEqual(['elevation', 'stats', 'track'])
    expect(Object.keys(asset.stats).sort()).toEqual([
      'ascentM', 'avgHeartRate', 'avgPaceSecPerKm', 'avgSpeedKmh', 'distanceKm', 'durationSec', 'maxElevationM',
    ])
    expect(new Set(asset.track.map(row => row.length))).toEqual(new Set([6]))
    expect(new Set(asset.elevation.map(row => row.length))).toEqual(new Set([2]))
  })
})
