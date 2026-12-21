import { drawRibbonCard, drawRibbonHeader, prepareRibbonProfile } from './elevationRibbonDraw'
import { planRibbonLayout } from './elevationRibbonMath'
import { createRibbonReader } from './elevationRibbonState'
import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'

/**
 * Title and the elapsed time at the top; an elevation profile card at the bottom whose filled part and cursor
 * follow the flight. Without an elevation profile only the title block is drawn.
 */
export function createElevationRibbonOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const reader = createRibbonReader(data, durationMs)
    const layout = planRibbonLayout(size, options.title !== null && options.title !== '')
    const hasProfile = data.elevationSamples.length > 0 && reader.totalKm > 0
    const profile = hasProfile ? prepareRibbonProfile(layout, data, reader.totalKm) : null
    return {
      draw(ctx, _tMs, { progress }) {
        const reading = reader.readAt(progress)
        drawRibbonHeader(ctx, layout, reading.elapsedSec, options, size.width)
        if (profile) {
          drawRibbonCard(ctx, layout, data, profile, reading, reader.totalKm, options)
        }
      },
    }
  }
}
