import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { drawOverlay } from './flyoverStatsDraw'
import { type OverlayPlan, planOverlay } from './flyoverStatsLayout'
import { createFlyoverStatsState } from './flyoverStatsState'
import { resolveStatsPlacement, STATS_LAYOUTS } from '../statsPosition'

/**
 * Title and live stats drawn over the flyover. The stats follow the flight (see createFlyoverStatsState); the
 * arrangement, position and offset in the options only decide where they sit. Text metrics need a context, so the layout is planned by the first draw.
 */
export function createFlyoverStatsOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const state = createFlyoverStatsState(data, options, durationMs)
    let plan: OverlayPlan | null = null
    return {
      draw(ctx, tMs, progress) {
        const placement = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
        plan ??= planOverlay({
          ctx,
          layout: placement.arrangement,
          position: placement.position,
          options,
          size,
          state 
        })
        if (!plan.title && plan.stats.length === 0) {
          return
        }
        drawOverlay(ctx, plan, state.layersAt(tMs, progress), options, size)
      },
    }
  }
}
