const EARTH_RADIUS_M = 6_371_008.8
const DEG = Math.PI / 180

export interface LocalFrame {
  lat0: number;
  lng0: number;
  cosLat0: number;
}

export interface LocalPoint {
  x: number;
  y: number;
}

export function createLocalFrame(lat0: number, lng0: number): LocalFrame {
  return {
    lat0,
    lng0,
    cosLat0: Math.cos(lat0 * DEG) 
  }
}

/** Equirectangular projection around the frame origin: x = east, y = north, in meters. */
export function toLocal(lat: number, lng: number, frame: LocalFrame): LocalPoint {
  return {
    x: (lng - frame.lng0) * DEG * EARTH_RADIUS_M * frame.cosLat0,
    y: (lat - frame.lat0) * DEG * EARTH_RADIUS_M,
  }
}

/** Compass bearing (degrees, 0 = north, clockwise) of the vector from `from` to `to`. */
export function bearingBetween(from: LocalPoint, to: LocalPoint): number {
  return Math.atan2(to.x - from.x, to.y - from.y) / DEG
}

/** Shifts each angle by multiples of 360° so consecutive values never jump by more than 180°. */
export function unwrapDegrees(angles: readonly number[]): number[] {
  const result: number[] = []
  let offset = 0
  for (let i = 0; i < angles.length; i++) {
    if (i > 0) {
      const delta = angles[i] - angles[i - 1]
      if (delta > 180) {
        offset -= 360
      } else if (delta < -180) {
        offset += 360
      }
    }
    result.push(angles[i] + offset)
  }
  return result
}

export function normalizeDegrees(angle: number): number {
  return ((angle % 360) + 360) % 360
}

/** Gaussian smoothing with weights renormalised at the edges (no shrinking towards zero). */
export function smoothGaussian(values: readonly number[], sigmaSamples: number): number[] {
  if (sigmaSamples <= 0 || values.length < 2) {
    return [...values]
  }
  const radius = Math.ceil(sigmaSamples * 3)
  const kernel: number[] = []
  for (let k = -radius; k <= radius; k++) {
    kernel.push(Math.exp(-(k * k) / (2 * sigmaSamples * sigmaSamples)))
  }
  return values.map((_, i) => {
    let sum = 0
    let weightSum = 0
    for (let k = -radius; k <= radius; k++) {
      const j = i + k
      if (j >= 0 && j < values.length) {
        const w = kernel[k + radius]
        sum += values[j] * w
        weightSum += w
      }
    }
    return sum / weightSum
  })
}

export function lerp(a: number, b: number, t: number): number {
  return a + ((b - a) * t)
}

/** Interpolates in log space (constant zoom speed), both values must be > 0. */
export function lerpLog(a: number, b: number, t: number): number {
  return Math.exp(lerp(Math.log(a), Math.log(b), t))
}

/** East / north offset (meters) of a point `distanceM` away in the compass direction `bearingDeg`. */
export function bearingToOffset(bearingDeg: number, distanceM: number): { east: number; north: number; } {
  return {
    east: Math.sin(bearingDeg * DEG) * distanceM,
    north: Math.cos(bearingDeg * DEG) * distanceM,
  }
}
