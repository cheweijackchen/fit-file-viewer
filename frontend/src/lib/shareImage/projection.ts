import type { Box, CanvasPoint, ElevationProfile, ElevationSample, GeoPoint } from './types'

/**
 * Equirectangular projection with cos(center latitude) correction.
 * Keeps aspect ratio, centers the track inside `box` (minus `padding`), north is up.
 */
export function projectTrack(points: GeoPoint[], box: Box, padding = 0): CanvasPoint[] {
  if (points.length === 0) {
    return []
  }

  const inner: Box = {
    x: box.x + padding,
    y: box.y + padding,
    width: Math.max(0, box.width - (padding * 2)),
    height: Math.max(0, box.height - (padding * 2)),
  }
  const center: CanvasPoint = {
    x: inner.x + (inner.width / 2),
    y: inner.y + (inner.height / 2) 
  }

  const lats = points.map(p => p.lat)
  const lngs = points.map(p => p.lng)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const minLng = Math.min(...lngs)
  const maxLng = Math.max(...lngs)
  const lngFactor = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)

  const worldWidth = (maxLng - minLng) * lngFactor
  const worldHeight = maxLat - minLat

  if (worldWidth === 0 && worldHeight === 0) {
    return points.map(() => ({
      ...center 
    }))
  }

  const scaleX = worldWidth > 0 ? inner.width / worldWidth : Infinity
  const scaleY = worldHeight > 0 ? inner.height / worldHeight : Infinity
  const scale = Math.min(scaleX, scaleY)

  const worldCenterX = ((minLng + maxLng) / 2) * lngFactor
  const worldCenterY = (minLat + maxLat) / 2

  return points.map(p => ({
    x: center.x + (((p.lng * lngFactor) - worldCenterX) * scale),
    y: center.y - ((p.lat - worldCenterY) * scale),
  }))
}

/**
 * Size of the box that tightly bounds the track once it is scaled to fit `maxWidth` × `maxHeight`
 * (padding included). Drawing the track in a box of this size keeps the same scale as
 * `projectTrack`, so the visible line touches every edge of the box except the padding.
 */
export function measureTrack(
  points: GeoPoint[],
  maxWidth: number,
  maxHeight: number,
  padding = 0,
): { width: number; height: number; } {
  if (points.length === 0) {
    return {
      width: 0,
      height: 0 
    }
  }
  const lats = points.map(p => p.lat)
  const lngs = points.map(p => p.lng)
  const minLat = Math.min(...lats)
  const maxLat = Math.max(...lats)
  const lngFactor = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180)
  const worldWidth = (Math.max(...lngs) - Math.min(...lngs)) * lngFactor
  const worldHeight = maxLat - minLat
  const innerWidth = Math.max(0, maxWidth - (padding * 2))
  const innerHeight = Math.max(0, maxHeight - (padding * 2))
  const scale = Math.min(
    worldWidth > 0 ? innerWidth / worldWidth : Infinity,
    worldHeight > 0 ? innerHeight / worldHeight : Infinity,
  )
  if (!Number.isFinite(scale)) {
    return {
      width: padding * 2,
      height: padding * 2 
    }
  }
  return {
    width: (worldWidth * scale) + (padding * 2),
    height: (worldHeight * scale) + (padding * 2),
  }
}

/** Maps elevation samples to a polyline filling `box` (x by distance, y by elevation). */
export function projectElevationProfile(samples: ElevationSample[], box: Box): ElevationProfile {
  if (samples.length === 0) {
    return {
      points: [],
      peak: null 
    }
  }

  const distances = samples.map(s => s.distanceKm)
  const elevations = samples.map(s => s.elevationM)
  const minDistance = Math.min(...distances)
  const maxDistance = Math.max(...distances)
  const minElevation = Math.min(...elevations)
  const maxElevation = Math.max(...elevations)
  const distanceRange = maxDistance - minDistance
  const elevationRange = maxElevation - minElevation

  const points = samples.map((sample, index) => ({
    x: distanceRange > 0
      ? box.x + (((sample.distanceKm - minDistance) / distanceRange) * box.width)
      : box.x + (samples.length > 1 ? (index / (samples.length - 1)) * box.width : box.width / 2),
    y: elevationRange > 0
      ? box.y + box.height - (((sample.elevationM - minElevation) / elevationRange) * box.height)
      : box.y + (box.height / 2),
  }))

  const peakIndex = elevations.indexOf(maxElevation)
  return {
    points,
    peak: {
      ...points[peakIndex],
      elevationM: maxElevation 
    },
  }
}
