import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { drawOverlay } from './flyoverStatsDraw'
import { type FlyoverStatsLayout, type OverlayPlan, planOverlay } from './flyoverStatsLayout'
import { createFlyoverStatsState } from './flyoverStatsState'

/**
 * Title and live stats drawn over the flyover. The stats follow the flight (see createFlyoverStatsState); the
 * layout only decides where they sit. Text metrics need a context, so the layout is planned by the first draw.
 */
export function createFlyoverStatsOverlay(layout: FlyoverStatsLayout): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const state = createFlyoverStatsState(data, options, durationMs)
    let plan: OverlayPlan | null = null
    return {
      draw(ctx, tMs, progress) {
        plan ??= planOverlay({
          ctx,
          layout,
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
