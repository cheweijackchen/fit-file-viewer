import { describe, expect, it } from 'vitest'
import { createFlyoverRenderer } from './flyoverRenderer'
import { FRAME_SAFE_PADDING, type FlyoverStatsLayout } from './flyoverStatsLayout'
import { createFlyoverStatsOverlay, measureFlyoverStatsBounds } from './flyoverStatsOverlay'
import { createFlyoverStatsState } from './flyoverStatsState'
import { computeFlyoverSegments } from './flyoverTimeline'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import { applyStatsPlacement, chooseStatsArrangement, chooseStatsPosition, resolveStatsPlacementChoice, resolveStatsOffset, STATS_LAYOUTS, statsSliderSpec, offsetToSlider } from '../statsPosition'
import { flyoverStatsTemplate } from '../templates/flyoverStats'
import type { ShareStatKey, ShareVideoOptions, StatsOffset, StatsPosition, VideoContext2D } from '../types'

const POINTS = 41
const DURATION_MS = 20000
const SIZE = {
  width: 1080,
  height: 1920 
}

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
  trackPoints: Array.from({ length: POINTS }, (_, i) => ({
    lat: 24 + (i * 0.001),
    lng: 121 + (Math.sin(i / 4) * 0.01),
  })),
  timeline,
  elevationSamples: [],
}

const TITLE_BASELINE = 150
const ALL_KEYS: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'avgHeartRate']

function makeOptions(statKeys: ShareStatKey[], title: string | null): ShareVideoOptions {
  return {
    trackColor: 'gold',
    textColor: 'black',
    markerColor: 'white',
    overlayTextColor: 'white',
    baseRouteColors: {
      light: 'lightgray',
      dark: 'dimgray',
      image: 'white' 
    },
    backgroundColors: {
      light: 'whitesmoke',
      dark: 'black' 
    },
    fonts: {
      text: 'sans-serif',
      numeric: 'monospace' 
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
    title,
    background: { kind: 'dark' },
    statKeys,
    durationMs: DURATION_MS,
  }
}

interface TextCall {
  text: string;
  left: number;
  right: number;
  y: number;
  size: number;
}

/** A canvas stand-in that records every fillText with its horizontal extent (CJK = 1em, others 0.6em wide). */
function createRecordingContext() {
  const state: Record<string, unknown> = {
    font: '10px sans-serif',
    textAlign: 'left',
    globalAlpha: 1,
    canvas: { width: SIZE.width },
  }
  const stack: Record<string, unknown>[] = []
  const texts: TextCall[] = []
  const measure = (text: string) => {
    const fontSize = Number(/(\d+(?:\.\d+)?)px/.exec(state.font as string)?.[1] ?? 10)
    return Array.from(text).reduce((sum, char) => sum + (fontSize * ((char.codePointAt(0) ?? 0) > 255 ? 1 : 0.6)), 0)
  }
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      switch (prop) {
        case 'measureText':
          return (text: string) => ({ width: measure(text) })
        case 'save':
          return () => stack.push({ ...target })
        case 'restore':
          return () => Object.assign(target, stack.pop())
        case 'createLinearGradient':
        case 'createRadialGradient':
          return () => ({ addColorStop: () => undefined })
        case 'fillText':
          return (text: string, x: number, y: number) => {
            const width = measure(text)
            const align = target.textAlign
            const left = align === 'center' ? x - (width / 2) : align === 'right' ? x - width : x
            texts.push({
              text,
              left,
              right: left + width,
              y,
              size: Number(/(\d+(?:\.\d+)?)px/.exec(target.font as string)?.[1] ?? 10),
            })
          }
        default:
          return prop in target ? target[prop] : () => undefined
      }
    },
    set(target, prop: string, value) {
      target[prop] = value
      return true
    },
  })
  return {
    ctx: ctx as unknown as VideoContext2D,
    texts,
  }
}

const segments = computeFlyoverSegments(DURATION_MS)

function drawOverlayAt(layout: FlyoverStatsLayout, position: StatsPosition | undefined, options: ShareVideoOptions, tMs: number, progress: number, offset?: StatsOffset) {
  const recording = createRecordingContext()
  createFlyoverStatsOverlay()({
    data,
    options: {
      ...options,
      statsArrangement: layout,
      statsPosition: position,
      statsOffset: offset,
    },
    size: SIZE,
    durationMs: DURATION_MS 
  }).draw(recording.ctx, tMs, {
    progress,
    bearingDeg: 0,
    markerAlpha: 1,
  })
  return recording.texts
}

describe('createFlyoverStatsState', () => {
  const options = makeOptions(['distance', 'pace', 'avgHeartRate'], null)
  const state = createFlyoverStatsState(data, options, DURATION_MS)
  const values = (tMs: number, progress: number) => state.layersAt(tMs, progress).map(layers => layers.map(layer => layer.item.value))

  it('shows the start state before the intro ends', () => {
    expect(values(0, 0)).toEqual([['0.00'], ['--'], ['--']])
  })

  it('counts the distance up monotonically while the camera follows the point', () => {
    const distances: number[] = []
    for (let i = 0; i <= 20; i++) {
      const progress = i / 20
      const t = segments.introEnd + (progress * (segments.travelEnd - segments.introEnd) * 0.999)
      distances.push(Number(values(t, progress)[0][0]))
    }
    expect(distances[0]).toBeGreaterThanOrEqual(0)
    expect(distances[10]).toBeGreaterThan(0)
    expect(distances.at(-1)).toBeLessThanOrEqual(4)
    distances.forEach((d, i) => i > 0 && expect(d).toBeGreaterThanOrEqual(distances[i - 1]))
    expect(distances.at(-1)).toBeGreaterThan(distances[0])
  })

  it('settles on the totals and the averages after the outro', () => {
    const layers = state.layersAt(DURATION_MS, 1)
    expect(layers.map(l => l.map(layer => layer.item.value))).toEqual([['4.00'], ['10:00'], ['95']])
    expect(layers.map(l => l[0].item.label)).toEqual(['Distance', 'Avg pace', 'Avg HR'])
    expect(layers.flat().every(layer => layer.alpha === 1 && !layer.fixedDigits)).toBe(true)
  })
})

const CASES = [
  ['row', 'top'],
  ['row', 'bottom'],
  ['column', 'topLeft'],
  ['column', 'topRight'],
  ['column', 'bottomLeft'],
  ['column', 'bottomRight'],
] as const

describe.each(CASES)('flyover stats overlay (%s, %s)', (layout, position) => {
  const titles = [
    'A very long activity title: Taiwan Hundred Peaks traverse, Xue Mountain main peak via Wuling Farm and back again',
    '雪山主峰與東峰經七卡山莊與三六九山莊的三天兩夜縱走加上翠池來回行程紀錄與心得分享',
    null,
  ]
  const times = [0, segments.introEnd, (segments.introEnd + segments.travelEnd) / 2, segments.travelEnd, segments.outroEnd, DURATION_MS]

  it.each([1, 5])('keeps every text inside the frame and clear of the title with %i stats', (count) => {
    for (const title of titles) {
      const options = makeOptions(ALL_KEYS.slice(0, count), title)
      for (const t of times) {
        const texts = drawOverlayAt(layout, position, options, t, Math.min(1, t / DURATION_MS))
        expect(texts.length).toBeGreaterThan(0)
        const titleText = title ? texts.find(text => text.y === TITLE_BASELINE) : undefined
        expect(!!titleText).toBe(!!title)
        for (const text of texts) {
          expect(text.left, text.text).toBeGreaterThanOrEqual(0)
          expect(text.right, text.text).toBeLessThanOrEqual(SIZE.width)
          expect(text.y, text.text).toBeGreaterThan(0)
          expect(text.y, text.text).toBeLessThanOrEqual(SIZE.height)
          if (titleText && text !== titleText) {
            expect(text.y - text.size, text.text).toBeGreaterThan(titleText.y)
          }
        }
      }
    }
  })

  it('draws no title when it is off, and no text without a title or stats', () => {
    expect(drawOverlayAt(layout, position, makeOptions(['distance'], 'My hike'), 0, 0).map(t => t.text)).toContain('My hike')
    expect(drawOverlayAt(layout, position, makeOptions(['distance'], null), 0, 0).map(t => t.text)).not.toContain('My hike')
    expect(drawOverlayAt(layout, position, makeOptions([], null), 0, 0)).toEqual([])
  })

  it('does not move a value horizontally while its digits change', () => {
    const options = makeOptions(['distance'], null)
    const rights = [0, 0.3, 0.9].map((progress) => {
      const texts = drawOverlayAt(layout, position, options, segments.introEnd + (progress * 8000), progress)
      return texts.find(t => /^\d+\.\d\d$/.test(t.text))?.right
    })
    expect(new Set(rights).size).toBe(1)
  })
})

describe('flyover stats overlay placement', () => {
  const options = makeOptions(ALL_KEYS, 'My hike')
  const draw = (layout: FlyoverStatsLayout, position: StatsPosition | undefined) =>
    drawOverlayAt(layout, position, options, DURATION_MS, 1).filter(text => text.y !== TITLE_BASELINE)
  const values = (texts: TextCall[]) => texts.filter(text => /^\d/.test(text.text))

  it('right-aligns the corner column against the right margin, with labels and units', () => {
    // Labels and units end at the margin; the value ends where its unit starts.
    const texts = draw('column', 'topRight').filter(text => !/^[\d-]/.test(text.text))
    expect(texts.length).toBeGreaterThan(5)
    for (const text of texts) {
      expect(text.right, text.text).toBeCloseTo(SIZE.width - 60)
    }
    const title = drawOverlayAt('column', 'topRight', options, 0, 0).find(text => text.y === TITLE_BASELINE)
    expect(title?.right).toBeCloseTo(SIZE.width - 60)
  })

  it('keeps the left corner column and its title at the left margin', () => {
    expect(Math.min(...draw('column', 'bottomLeft').map(text => text.left))).toBeCloseTo(60)
    const title = drawOverlayAt('column', 'bottomLeft', options, 0, 0).find(text => text.y === TITLE_BASELINE)
    expect(title?.left).toBeCloseTo(60)
  })

  it('anchors the bottom column and the bottom row on the same baseline near the bottom', () => {
    const baseline = (texts: TextCall[]) => Math.max(...values(texts).map(text => text.y))
    expect(baseline(draw('column', 'bottomLeft'))).toBe(1770)
    expect(baseline(draw('column', 'bottomRight'))).toBe(1770)
    expect(baseline(draw('row', 'bottom'))).toBe(1770)
    expect(baseline(draw('column', 'topLeft'))).toBeLessThan(1770)
  })

  it('falls back to the arrangement default for a missing or foreign position', () => {
    expect(draw('row', undefined)).toEqual(draw('row', 'top'))
    expect(draw('row', 'topLeft')).toEqual(draw('row', 'top'))
    expect(draw('column', undefined)).toEqual(draw('column', 'topLeft'))
    expect(draw('column', 'bottom')).toEqual(draw('column', 'topLeft'))
    expect(draw('column', 'top')).toEqual(draw('column', 'topLeft'))
  })

  it('falls back to the row for a missing or unknown arrangement', () => {
    const drawWith = (arrangement: unknown, position?: StatsPosition) => drawOverlayAt('row', position, {
      ...options,
      statsArrangement: arrangement as 'row' 
    }, DURATION_MS, 1)
    expect(drawWith(undefined)).toEqual(drawOverlayAt('row', 'top', options, DURATION_MS, 1))
    expect(drawWith('diagonal', 'bottom')).toEqual(drawOverlayAt('row', 'bottom', options, DURATION_MS, 1))
  })
})

describe.each(CASES)('flyover stats offset (%s, %s)', (layout, position) => {
  const titles = ['A very long title: Taiwan Hundred Peaks traverse via Wuling Farm and back again', null]
  const nonTitle = (texts: TextCall[]) => texts.filter(text => text.y !== TITLE_BASELINE)

  it('moves the whole stats block by the offset when it fits, and never the title', () => {
    const options = makeOptions(ALL_KEYS.slice(0, 3), 'My hike')
    const base = drawOverlayAt(layout, position, options, DURATION_MS, 1)
    const moved = drawOverlayAt(layout, position, options, DURATION_MS, 1, {
      x: 7,
      y: 11 
    })
    // A small step may be clamped where the anchor sits against a limit: take the direction that has room.
    const dx = moved.find(t => t.y === TITLE_BASELINE)?.left === base.find(t => t.y === TITLE_BASELINE)?.left ? 0 : NaN
    expect(dx).toBe(0)
    const stats = nonTitle(base)
    const shifted = nonTitle(moved)
    expect(shifted).toHaveLength(stats.length)
    const dys = new Set(shifted.map((t, i) => t.y - stats[i].y))
    const dxs = new Set(shifted.map((t, i) => t.left - stats[i].left))
    expect(dys.size).toBe(1)
    expect(dxs.size).toBe(1)
  })

  it.each([
    {
      x: 7,
      y: 0 
    }, {
      x: -7,
      y: 0 
    }, {
      x: 0,
      y: 11 
    }, {
      x: 0,
      y: -11 
    },
  ])('shifts exactly by %o when that direction has room', (offset) => {
    const options = makeOptions(ALL_KEYS.slice(0, 3), 'My hike')
    const base = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1))
    const moved = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1, offset))
    const shiftX = moved[0].left - base[0].left
    const shiftY = moved[0].y - base[0].y
    // Either the full offset or 0 (anchored against a limit); never a different amount.
    expect([0, offset.x]).toContain(shiftX)
    expect([0, offset.y]).toContain(shiftY)
    moved.forEach((t, i) => {
      expect(t.left - base[i].left).toBeCloseTo(shiftX)
      expect(t.y - base[i].y).toBeCloseTo(shiftY)
    })
  })

  it('moves toward the open side by the full offset', () => {
    const options = makeOptions(ALL_KEYS.slice(0, 3), 'My hike')
    const bottom = position.startsWith('bottom') || position === 'bottom'
    const right = position.endsWith('Right')
    const offset = {
      x: layout === 'row' ? 0 : (right ? -40 : 40),
      y: bottom ? -40 : 40 
    }
    const base = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1))
    const moved = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1, offset))
    expect(moved[0].y - base[0].y).toBeCloseTo(offset.y)
    expect(moved[0].left - base[0].left).toBeCloseTo(offset.x)
  })

  describe.each([1, 5])('measured bounds with %i stats', (count) => {
    const inside = (texts: TextCall[], titleText: TextCall | undefined) => {
      for (const text of nonTitle(texts)) {
        expect(text.left, text.text).toBeGreaterThanOrEqual(FRAME_SAFE_PADDING - 0.001)
        expect(text.right, text.text).toBeLessThanOrEqual(SIZE.width - FRAME_SAFE_PADDING + 0.001)
        expect(text.y, text.text).toBeLessThanOrEqual(SIZE.height - FRAME_SAFE_PADDING + 0.001)
        expect(text.y - text.size, text.text).toBeGreaterThanOrEqual((titleText ? titleText.y : 0) + (titleText ? 0 : FRAME_SAFE_PADDING) - 0.001)
      }
    }

    it.each(titles)('contain 0, keep the block inside the frame and below the title at every end, and clamp beyond (title: %s)', (title) => {
      const options = {
        ...makeOptions(ALL_KEYS.slice(0, count), title),
        statsArrangement: layout,
        statsPosition: position,
      }
      const bounds = measureFlyoverStatsBounds(data, options, SIZE, createRecordingContext().ctx)
      for (const axis of ['x', 'y'] as const) {
        expect(bounds[axis][0]).toBeLessThanOrEqual(0)
        expect(bounds[axis][1]).toBeGreaterThanOrEqual(0)
      }
      const base = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1))
      for (const x of [bounds.x[0], bounds.x[1]]) {
        for (const y of [bounds.y[0], bounds.y[1]]) {
          const texts = drawOverlayAt(layout, position, options, DURATION_MS, 1, {
            x,
            y 
          })
          inside(texts, title ? texts.find(text => text.y === TITLE_BASELINE) : undefined)
          // The offset is honoured exactly: bounds are what the draw-time clamp uses.
          const moved = nonTitle(texts)
          expect(moved[0].left - base[0].left).toBeCloseTo(x)
          expect(moved[0].y - base[0].y).toBeCloseTo(y)
        }
      }
      // One step past the end is clamped back to it.
      const beyond = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1, {
        x: bounds.x[1] + 10,
        y: bounds.y[0] - 10 
      }))
      expect(beyond[0].left - base[0].left).toBeCloseTo(bounds.x[1])
      expect(beyond[0].y - base[0].y).toBeCloseTo(bounds.y[0])
      const beyondOther = nonTitle(drawOverlayAt(layout, position, options, DURATION_MS, 1, {
        x: bounds.x[0] - 10,
        y: bounds.y[1] + 10 
      }))
      expect(beyondOther[0].left - base[0].left).toBeCloseTo(bounds.x[0])
      expect(beyondOther[0].y - base[0].y).toBeCloseTo(bounds.y[1])
    })

    it('leave room in the directions a static rule would have forbidden', () => {
      const options = {
        ...makeOptions(ALL_KEYS.slice(0, count), 'My hike'),
        statsArrangement: layout,
        statsPosition: position,
      }
      const bounds = measureFlyoverStatsBounds(data, options, SIZE, createRecordingContext().ctx)
      if (position === 'top') {
        expect(bounds.y[0]).toBeLessThan(0)
      }
      if (layout === 'row') {
        expect(bounds.x[0]).toBeLessThan(0)
        expect(bounds.x[1]).toBeGreaterThan(0)
      }
      if (position.endsWith('Left')) {
        expect(bounds.x[0]).toBeLessThan(0)
      }
      if (position.endsWith('Right')) {
        expect(bounds.x[1]).toBeGreaterThan(0)
      }
    })
  })
})

describe('stats choice helpers', () => {
  it('keeps a finite offset under a generous cap and drops invalid values', () => {
    expect(resolveStatsOffset(undefined)).toEqual({
      x: 0,
      y: 0 
    })
    expect(resolveStatsOffset({
      x: Number.NaN,
      y: 5 
    })).toEqual({
      x: 0,
      y: 5 
    })
    expect(resolveStatsOffset({
      x: -50,
      y: 50 
    })).toEqual({
      x: -50,
      y: 50 
    })
    expect(resolveStatsOffset({
      x: 99999,
      y: -99999 
    })).toEqual({
      x: 1080,
      y: -1920 
    })
  })

  it('maps bounds onto a centred slider: 0 at the centre, thumb limited to the real bounds, vertical mirrored', () => {
    const x = statsSliderSpec('x', [-36, 120], 10)
    expect(x).toEqual({
      min: -36,
      max: 120,
      domain: [-120, 120] 
    })
    // Offsets to the right / up are positive slider values: y is mirrored.
    const y = statsSliderSpec('y', [-91, 40], 10)
    expect(y).toEqual({
      min: -40,
      max: 91,
      domain: [-100, 100] 
    })
    expect(offsetToSlider('y', -91)).toBe(91)
    expect(offsetToSlider('y', 40)).toBe(-40)
    expect(offsetToSlider('x', 7)).toBe(7)
    expect(offsetToSlider('y', 0)).toBe(0)
    // No room at all still gives a usable track around 0.
    expect(statsSliderSpec('x', [0, 0], 10)).toEqual({
      min: 0,
      max: 0,
      domain: [-10, 10] 
    })
    // Real bounds always lie inside the domain, whose centre is 0.
    for (const spec of [x, y]) {
      expect(spec.domain[0] + spec.domain[1]).toBe(0)
      expect(spec.min).toBeGreaterThanOrEqual(spec.domain[0])
      expect(spec.max).toBeLessThanOrEqual(spec.domain[1])
    }
  })

  it('offers the template bounds through statsOffsetBounds', () => {
    const options = {
      ...makeOptions(ALL_KEYS.slice(0, 3), 'My hike'),
      statsArrangement: 'row' as const,
      statsPosition: 'top' as const,
    }
    const viaModule = measureFlyoverStatsBounds(data, options, SIZE, createRecordingContext().ctx)
    expect(viaModule.y[0]).toBeLessThan(0)
    expect(viaModule.y[1]).toBeGreaterThan(0)
    expect(flyoverStatsTemplate.statsOffsetBounds).toBeTypeOf('function')
  })

  it('defaults to a row at the top, and falls back to defaults for an invalid stored placement', () => {
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, undefined)).toEqual({
      arrangement: 'row',
      position: 'top' 
    })
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, { arrangement: 'column' }).position).toBe('topLeft')
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, {
      arrangement: 'diagonal' as never,
      positions: { row: 'topLeft' } 
    })).toEqual({
      arrangement: 'row',
      position: 'top' 
    })
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, {
      arrangement: 'column',
      positions: { column: 'bottom' } 
    }).position).toBe('topLeft')
  })

  it('keeps the same placement object when the same position or arrangement is picked again', () => {
    const tuned = {
      arrangement: 'column',
      positions: { column: 'topLeft' } 
    } as const
    expect(chooseStatsPosition(STATS_LAYOUTS, tuned, 'topLeft')).toBe(tuned)
    expect(chooseStatsArrangement(STATS_LAYOUTS, tuned, 'column')).toBe(tuned)
    expect(chooseStatsPosition(STATS_LAYOUTS, tuned, 'bottomRight')).toEqual({
      arrangement: 'column',
      positions: { column: 'bottomRight' },
    })
  })

  it('applyStatsPlacement resets that template\'s offset only when the placement changes, without mutating', () => {
    const placements = {
      a: {
        arrangement: 'column',
        positions: { column: 'topLeft' } 
      } 
    } as const
    const offsets = {
      a: {
        x: 50,
        y: -20 
      },
      b: {
        x: 1,
        y: 2 
      } 
    }
    const unchanged = applyStatsPlacement(placements, offsets, 'a', placements.a)
    expect(unchanged.placements).toBe(placements)
    expect(unchanged.offsets).toBe(offsets)

    const next = applyStatsPlacement(placements, offsets, 'a', chooseStatsPosition(STATS_LAYOUTS, placements.a, 'bottomRight'))
    expect(next.placements.a?.positions?.column).toBe('bottomRight')
    expect(next.offsets).toEqual({
      a: {
        x: 0,
        y: 0 
      },
      b: {
        x: 1,
        y: 2 
      } 
    })
    expect(offsets.a).toEqual({
      x: 50,
      y: -20 
    })
    expect(placements.a.positions.column).toBe('topLeft')
  })

  it('restores the position of each arrangement when switching back', () => {
    let choice = chooseStatsPosition(STATS_LAYOUTS, undefined, 'bottom')
    choice = chooseStatsArrangement(STATS_LAYOUTS, choice, 'column')
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, choice)).toEqual({
      arrangement: 'column',
      position: 'topLeft' 
    })
    choice = chooseStatsPosition(STATS_LAYOUTS, choice, 'bottomRight')
    choice = chooseStatsArrangement(STATS_LAYOUTS, choice, 'row')
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, choice)).toEqual({
      arrangement: 'row',
      position: 'bottom' 
    })
    choice = chooseStatsArrangement(STATS_LAYOUTS, choice, 'column')
    expect(resolveStatsPlacementChoice(STATS_LAYOUTS, choice).position).toBe('bottomRight')
  })
})

describe('flyover stats template', () => {
  it('declares the row and column positions, the first of each being the default', () => {
    expect(flyoverStatsTemplate.statsLayouts).toEqual({
      row: ['top', 'bottom'],
      column: ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'],
    })
  })

  it('declares flyover-like flags: white text over the map, camera distance, no background or route position', () => {
    expect(flyoverStatsTemplate.id).toBe('flyoverStats')
    expect(flyoverStatsTemplate.showsText).toBe(true)
    expect(flyoverStatsTemplate.supportsBackground).toBe(false)
    expect(flyoverStatsTemplate.supportsTrackPosition).toBe(false)
    expect(flyoverStatsTemplate.supportsCameraDistance).toBe(true)
    expect(flyoverStatsTemplate.requirements).toEqual(['track'])
  })
})

describe('createFlyoverRenderer overlay', () => {
  const options = makeOptions(['distance'], 'My hike')
  const thumbnailTexts = (withOverlay: boolean) => {
    const recording = createRecordingContext()
    createFlyoverRenderer({
      data,
      options,
      size: SIZE,
      createOverlay: withOverlay ? createFlyoverStatsOverlay() : undefined 
    }).drawThumbnail?.(recording.ctx)
    return recording.texts.map(t => t.text)
  }

  it('draws no text for the plain flyover', () => {
    expect(thumbnailTexts(false)).toEqual([])
  })

  it('shows the title and the final stats on the thumbnail of a stats flyover', () => {
    expect(thumbnailTexts(true)).toEqual(expect.arrayContaining(['My hike', '4.00']))
  })
})
