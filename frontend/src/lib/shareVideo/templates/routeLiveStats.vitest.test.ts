import { VIDEO_TEMPLATES } from './index'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'

class FakePath2D {
  constructor(public d?: string) {}
}

const POINTS = 41
const trackPoints = Array.from({ length: POINTS }, (_, i) => ({
  lat: 24 + (i * 0.001),
  lng: 121 + (Math.sin(i / 4) * 0.01),
}))
// Slower and slower: the instant pace gets longer (wider) than the 6:40 average.
const timeline: TrackTimelinePoint[] = Array.from({ length: POINTS }, (_, i) => ({
  elapsedSec: (i * 20) + (i * i),
  distanceKm: i * 0.1,
  heartRate: 90 + i,
  altitudeM: 1000 + (i * 2),
}))

const data: ShareRenderData = {
  stats: {
    distanceKm: 4,
    ascentM: 90,
    durationSec: 2400,
    maxElevationM: 1080,
    avgHeartRate: 95,
    avgPaceSecPerKm: 600,
    avgSpeedKmh: 6,
    activityName: 'Hike',
  },
  trackPoints,
  timeline,
  elevationSamples: [],
}

const options: ShareVideoOptions = {
  trackColor: 'gold',
  textColor: 'white',
  markerColor: 'white',
  overlayTextColor: 'white',
  baseRouteColors: {
    light: 'lightgray',
    dark: 'dimgray',
    image: 'white',
  },
  backgroundColors: {
    light: 'whitesmoke',
    dark: 'black',
  },
  fonts: {
    text: 'sans-serif',
    numeric: 'monospace',
  },
  labels: {
    distance: 'Distance',
    ascent: 'Ascent',
    time: 'Time',
    avgPace: 'Avg pace',
    avgSpeed: 'Avg speed',
    avgHeartRate: 'Avg HR',
    maxElevation: 'Max',
    pace: 'Pace',
    speed: 'Speed',
    heartRate: 'HR',
  },
  title: null,
  background: { kind: 'dark' },
  statKeys: ['duration', 'distance', 'ascent', 'pace', 'speed', 'avgHeartRate', 'maxElevation'],
  durationMs: 10000,
}

interface TextCall {
  text: string;
  x: number;
  y: number;
  alpha: number;
}

/** Every fillText of one frame, with the globalAlpha in effect (monospace stub: 10px per char). */
function textsAt(template: 'routeReveal' | 'routeRevealIcons', d: ShareRenderData, t: number): TextCall[] {
  const target: Record<string, unknown> = { globalAlpha: 1 }
  const stack: number[] = []
  const texts: TextCall[] = []
  const ctx = new Proxy(target, {
    get(_, prop: string) {
      if (prop === 'measureText') {
        return (text: string) => ({ width: text.length * 10 })
      }
      if (prop === 'save') {
        return () => stack.push(target.globalAlpha as number)
      }
      if (prop === 'restore') {
        return () => {
          target.globalAlpha = stack.pop() ?? 1
        }
      }
      if (prop === 'fillText') {
        return (text: string, x: number, y: number) => {
          texts.push({
            text,
            x,
            y,
            alpha: target.globalAlpha as number 
          })
        }
      }
      if (prop in target) {
        return target[prop]
      }
      return () => undefined
    },
    set(_, prop: string, value) {
      target[prop] = value
      return true
    },
  })
  VIDEO_TEMPLATES[template].createRenderer(d, options).drawFrame(ctx as unknown as CanvasRenderingContext2D, t)
  return texts
}

describe.each(['routeReveal', 'routeRevealIcons'] as const)('%s live stats', (template) => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath2D)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const T = 10000
  const travelEnd = T - 3500
  const values = (t: number) => textsAt(template, data, t).map(c => c.text)

  it('counts up from zero during the travel, the clock and odometer never going back', () => {
    const intro = values(0)
    expect(intro).toContain('0:00:00')
    expect(intro).toContain('0.00')
    expect(intro.filter(text => text === '--').length).toBeGreaterThanOrEqual(3)

    const clocks: number[] = []
    const distances: number[] = []
    for (let t = 500; t <= travelEnd; t += 250) {
      const texts = values(t)
      const clock = texts.find(text => /^\d:\d\d:\d\d$/.test(text)) as string
      const [h, m, s] = clock.split(':').map(Number)
      clocks.push((h * 3600) + (m * 60) + s)
      distances.push(Number(texts.find(text => /^\d+\.\d\d$/.test(text))))
    }
    expect(clocks[0]).toBe(0)
    expect(clocks.at(-1)).toBe(2400)
    expect(distances.at(-1)).toBe(4)
    clocks.forEach((c, i) => i > 0 && expect(c).toBeGreaterThanOrEqual(clocks[i - 1]))
    distances.forEach((d, i) => i > 0 && expect(d).toBeGreaterThanOrEqual(distances[i - 1]))
  })

  it('shows instant labels while travelling and average labels in the hold', () => {
    const labelCase = (text: string) => (template === 'routeRevealIcons' ? text.toUpperCase() : text)
    const travelling = values(5000)
    expect(travelling).toContain(labelCase('Pace'))
    expect(travelling).toContain(labelCase('HR'))
    expect(travelling).not.toContain(labelCase('Avg pace'))
    const hold = values(T)
    expect(hold).toContain(labelCase('Avg pace'))
    expect(hold).toContain(labelCase('Avg speed'))
    expect(hold).toContain(labelCase('Avg HR'))
    expect(hold).not.toContain(labelCase('Pace'))
  })

  it('cross-fades the average in during the pop', () => {
    const popStart = textsAt(template, data, travelEnd)
    const popMid = textsAt(template, data, travelEnd + 300)
    const popLate = textsAt(template, data, travelEnd + 450)
    const label = (text: string) => (template === 'routeRevealIcons' ? text.toUpperCase() : text)
    expect(popStart.some(c => c.text === label('Pace'))).toBe(true)
    expect(popStart.some(c => c.text === label('Avg pace'))).toBe(false)
    // exactly halfway neither is visible yet / any more, later the average fades in
    expect(popMid.some(c => c.text === label('Pace') && c.alpha > 0)).toBe(false)
    expect(popLate.some(c => c.text === label('Avg pace'))).toBe(true)
  })

  it('hold frames show exactly the former static stats', () => {
    const withoutTimeline: ShareRenderData = {
      ...data,
      timeline: undefined 
    }
    const hold = textsAt(template, data, T)
    const staticHold = textsAt(template, withoutTimeline, T)
    expect(hold.map(c => c.text)).toEqual(staticHold.map(c => c.text))
    expect(hold.map(c => c.alpha)).toEqual(staticHold.map(c => c.alpha))
    expect(hold.map(c => c.y)).toEqual(staticHold.map(c => c.y))
    // x of every value, unit and label is the former static layout's, exactly
    expect(hold.map(c => c.x)).toEqual(staticHold.map(c => c.x))
  })

  it('zero-pads pace minutes and speed integers (live and average), so their width never changes', () => {
    const texts: string[] = []
    for (let t = 500; t <= T; t += 100) {
      texts.push(...values(t))
    }
    const paces = texts.filter(text => /^\d+:\d\d$/.test(text))
    const speeds = texts.filter(text => /^\d+\.\d$/.test(text))
    expect(paces.length).toBeGreaterThan(0)
    expect(speeds.length).toBeGreaterThan(0)
    expect(paces.every(text => text.length === 5)).toBe(true)
    expect(speeds.every(text => text.length === 4)).toBe(true)
    // the average (hold) is padded too
    expect(values(T)).toEqual(expect.arrayContaining(['10:00', '06.0']))
  })

  it('puts the pace value at the same x for one- and two-digit minutes', () => {
    const paceX = (t: number) => textsAt(template, data, t).find(c => /^\d\d:\d\d$/.test(c.text))
    const fast = [...Array(40).keys()].map(i => 500 + (i * 100)).map(paceX).find(c => c?.text.startsWith('0'))
    const slow = [...Array(40).keys()].map(i => 500 + (i * 100)).map(paceX).find(c => c && !c.text.startsWith('0'))
    expect(fast).toBeDefined()
    expect(slow).toBeDefined()
    expect(fast?.x).toBe(slow?.x)
  })

  it('hands the reserved layout over to the static one smoothly during the pop', () => {
    // heart rate: live up to 3 digits reserved, the average (95) has 2 → its unit slides left
    const unitX = (t: number, d: ShareRenderData = data) =>
      textsAt(template, d, t).find(c => c.text === ' bpm')?.x as number
    const staticData: ShareRenderData = {
      ...data,
      timeline: undefined 
    }
    const before = unitX(travelEnd)
    const early = unitX(travelEnd + 100)
    const late = unitX(travelEnd + 250)
    expect(before).not.toBe(unitX(T, staticData))
    // moves monotonically and ends exactly on the static layout
    expect(Math.abs(late - unitX(T, staticData))).toBeLessThan(Math.abs(early - unitX(T, staticData)))
    expect(Math.abs(early - unitX(T, staticData))).toBeLessThan(Math.abs(before - unitX(T, staticData)))
    expect(unitX(T)).toBe(unitX(T, staticData))
  })

  it('keeps each value\'s right edge, unit and label where they are while the numbers change', () => {
    const edges = new Map<string, Set<number>>()
    const record = (key: string, x: number) => edges.set(key, (edges.get(key) ?? new Set()).add(x))
    for (let t = 500; t <= travelEnd; t += 100) {
      for (const call of textsAt(template, data, t)) {
        if (/^[\d:.,]+$/.test(call.text) || call.text === '--') {
          record(`value@${call.y}`, call.x + (call.text.length * 10))
        } else if (call.text.startsWith(' ')) {
          record(`unit@${call.y}`, call.x)
        } else {
          // labels: icons template is left-aligned, the plain one centred (x is the centre)
          record(`label@${call.y}`, call.x)
        }
      }
    }
    expect(edges.size).toBeGreaterThan(0)
    for (const [key, xs] of edges) {
      // "--" has no unit, so only the value right edge and the label are compared strictly
      if (key.startsWith('value@') || key.startsWith('label@')) {
        expect([key, [...xs]]).toEqual([key, [[...xs][0]]])
      }
    }
  })
})
