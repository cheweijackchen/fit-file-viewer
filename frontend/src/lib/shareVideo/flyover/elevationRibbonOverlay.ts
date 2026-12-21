import { drawRibbonCard, drawRibbonHeader } from './elevationRibbonDraw'
import { planRibbonLayout } from './elevationRibbonMath'
import { createRibbonReader } from './elevationRibbonState'
import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'

/**
 * Title and trip summary at the top; an elevation profile card at the bottom whose filled part and cursor
 * follow the flight. Without an elevation profile only the title block is drawn.
 */
export function createElevationRibbonOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const reader = createRibbonReader(data, durationMs)
    const layout = planRibbonLayout(size, options.title !== null && options.title !== '')
    const hasProfile = data.elevationSamples.length > 0 && reader.totalKm > 0
    return {
      draw(ctx, _tMs, { progress }) {
        drawRibbonHeader(ctx, layout, data, options, size.width)
        if (hasProfile) {
          drawRibbonCard(ctx, layout, data, reader.readAt(progress), reader.totalKm, options)
        }
      },
    }
  }
}
