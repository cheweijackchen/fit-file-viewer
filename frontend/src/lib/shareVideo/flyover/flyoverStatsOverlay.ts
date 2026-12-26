import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { drawOverlay } from './flyoverStatsDraw'
import { overlayAreas, type OverlayPlan, planOverlay } from './flyoverStatsLayout'
import { createFlyoverStatsState } from './flyoverStatsState'
import type { ShareRenderData } from '../../shareImage/types'
import { NO_STATS_OFFSET, resolveStatsPlacement, STATS_LAYOUTS } from '../statsPosition'
import type { ShareVideoOptions, StatsOffsetBounds, VideoContext2D } from '../types'

/**
 * Title and live stats drawn over the flyover. The stats follow the flight (see createFlyoverStatsState); the
 * arrangement, position and offset in the options only decide where they sit. Text metrics need a context, so the layout is planned by the first draw.
 */
export function createFlyoverStatsOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const state = createFlyoverStatsState(data, options, durationMs)
    let plan: OverlayPlan | null = null
    function inputFor(ctx: VideoContext2D) {
      const placement = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
      return {
        ctx,
        layout: placement.arrangement,
        position: placement.position,
        options,
        size,
        state,
      }
    }
    const planFor = (ctx: VideoContext2D) => (plan ??= planOverlay(inputFor(ctx)))
    return {
      occupied: ctx => overlayAreas(inputFor(ctx), planFor(ctx)),
      draw(ctx, tMs, { progress }) {
        const plan = planFor(ctx)
        if (!plan.title && plan.stats.length === 0) {
          return
        }
        drawOverlay(ctx, plan, state.layersAt(tMs, progress), options, size)
      },
    }
  }
}

const NO_BOUNDS: StatsOffsetBounds = {
  x: [0, 0],
  y: [0, 0],
}

function createMeasureContext(): VideoContext2D | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(1, 1).getContext('2d')
  }
  return typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
}

/**
 * How far the stats block can be moved for these inputs: plans the overlay (offset ignored) on a measuring context with the
 * same fonts and template units as the renderer. Fonts must be loaded; the draw-time limit is the same function of the layout.
 */
export function measureFlyoverStatsBounds(
  data: ShareRenderData,
  options: ShareVideoOptions,
  size: { width: number; height: number; },
  ctx: VideoContext2D | null = createMeasureContext(),
): StatsOffsetBounds {
  if (!ctx) {
    return NO_BOUNDS
  }
  const placement = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
  const planOptions = {
    ...options,
    statsOffset: NO_STATS_OFFSET 
  }
  return planOverlay({
    ctx,
    layout: placement.arrangement,
    position: placement.position,
    options: planOptions,
    size,
    state: createFlyoverStatsState(data, planOptions, options.durationMs),
  }).bounds
}
