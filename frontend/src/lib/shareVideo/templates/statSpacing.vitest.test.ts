import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { KeyedStatItem, RouteAnimationConfig } from './routeAnimation'
import { MARKER_OUTER_RADIUS, planRouteLayout, STATS_AREA_HEIGHT } from './routeAnimation'
import { createStatsBlock as createPlainBlock } from './routeReveal'
import { createStatsBlock as createIconsBlock } from './routeRevealIcons'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareStatKey, ShareVideoOptions } from '../types'

// Ink of the real fonts, in em above / below the baseline. CJK labels reach higher than Latin capitals.
const DIGIT_INK = {
  ascent: 0.73,
  descent: 0,
}
const LATIN_INK = {
  ascent: 0.73,
  descent: 0,
}
const CJK_INK = {
  ascent: 0.86,
  descent: 0.1,
}

const KEYS: ShareStatKey[] = ['distance', 'duration', 'ascent', 'pace', 'avgHeartRate']
const LABELS = {
  latin: ['DISTANCE', 'TIME', 'ASCENT', 'AVG PACE', 'AVG HR'],
  cjk: ['距離', '時間', '總爬升', '平均配速', '平均心率'],
}

const options = {
  trackColor: 'gold',
  textColor: 'white',
  fonts: {
    text: 'sans-serif',
    numeric: 'monospace',
  },
  title: 'My hike',
} as unknown as ShareVideoOptions

function stats(labels: string[], count: number): KeyedStatItem[] {
  return KEYS.slice(0, count).map((key, i) => ({
    key,
    item: {
      label: labels[i],
      value: `${i + 1}0`,
      unit: 'km',
    },
  }))
}

interface Ink {
  top: number;
  bottom: number;
}

/** Records the vertical ink of every value / label and the box of every icon. */
function createInkContext() {
  const texts: (Ink & { text: string; size: number; })[] = []
  const icons: Ink[] = []
  let font = ''
  let iconY = 0
  const target: Record<string, unknown> = {
    measureText: (text: string) => ({ width: text.length * 10 }),
    translate: (_: number, y: number) => {
      iconY = y
    },
    scale: (scale: number) => {
      icons.push({
        top: iconY,
        bottom: iconY + (scale * 24),
      })
    },
    fillText: (text: string, _: number, baseline: number) => {
      const size = Number(/([\d.]+)px/.exec(font)?.[1])
      const ink = /\p{Script=Han}/u.test(text) ? CJK_INK : (/[A-Z]/.test(text) ? LATIN_INK : DIGIT_INK)
      texts.push({
        text,
        size,
        top: baseline - (size * ink.ascent),
        bottom: baseline + (size * ink.descent),
      })
    },
  }
  const ctx = new Proxy(target, {
    get: (_, prop: string) => (prop in target ? target[prop] : () => {}),
    set: (_, prop: string, value) => {
      if (prop === 'font') {
        font = value
      }
      return true
    },
  })
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    texts,
    icons,
  }
}

const TOP = 1000

describe.each([
  ['routeReveal', createPlainBlock],
  ['routeRevealIcons', createIconsBlock],
] as const)('%s stat group spacing', (templateId, factory) => {
  beforeAll(() => {
    vi.stubGlobal('Path2D', class {})
  })
  afterAll(() => {
    vi.unstubAllGlobals()
  })

  describe.each(['latin', 'cjk'] as const)('%s labels', (script) => {
    it.each([1, 2, 3, 4, 5])('keeps %i groups apart and inside the block', (count) => {
      const labels = LABELS[script]
      const block = factory(stats(labels, count), options)
      const { ctx, texts, icons } = createInkContext()
      block.draw(ctx, TOP)

      const groups = labels.slice(0, count).map((label, i) => {
        const labelInk = texts.find(t => t.text === label)!
        const valueInk = texts.find(t => t.text === `${i + 1}0`)!
        const parts: Ink[] = [labelInk, valueInk, ...(icons[i] ? [icons[i]] : [])]
        return {
          top: Math.min(...parts.map(p => p.top)),
          bottom: Math.max(...parts.map(p => p.bottom)),
          inner: templateId === 'routeReveal' ? valueInk.top - labelInk.bottom : labelInk.top - valueInk.bottom,
          labelSize: labelInk.size,
        }
      })
      const gaps = groups.slice(1).map((group, i) => group.top - groups[i].bottom)

      for (const gap of gaps) {
        expect(gap).toBeGreaterThanOrEqual(2 * Math.max(...groups.map(g => g.inner)))
        expect(Math.abs(gap - gaps[0])).toBeLessThan(3)
      }
      expect(groups[0].top).toBeGreaterThanOrEqual(TOP - 1)
      expect(groups.at(-1)!.bottom).toBeLessThanOrEqual(TOP + block.height + 1)
      expect(block.height).toBeLessThanOrEqual(STATS_AREA_HEIGHT + 0.001)
      // Scaled-down labels must stay readable in the 1080 px wide video.
      expect(groups[0].labelSize).toBeGreaterThanOrEqual(26)
    })

    it('stays below the route with five groups', () => {
      const block = factory(stats(LABELS[script], 5), options)
      const data = {
        trackPoints: Array.from({ length: 20 }, (_, i) => ({
          lat: 24 + (i * 0.005),
          lng: 121 + (i * 0.0005),
        })),
      } as ShareRenderData
      const config: RouteAnimationConfig = { createStatsBlock: factory }
      const layout = planRouteLayout(data, options, config, block.height)
      const routeBottom = Math.max(...layout.points.map(p => p.y)) + MARKER_OUTER_RADIUS
      expect(layout.statsTop).toBeGreaterThan(routeBottom)
    })
  })
})
