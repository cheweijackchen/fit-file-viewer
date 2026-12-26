import { ascentTransitionProgress, hasAscentTransition } from './elevationAscentTransition'
import { drawRibbonCard, drawRibbonHeader, prepareRibbonProfile, ribbonHeaderArea } from './elevationRibbonDraw'
import { planRibbonLayout } from './elevationRibbonMath'
import { createRibbonReader } from './elevationRibbonState'
import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { formatShareDuration } from '../../shareImage/format'

/**
 * Title and the elapsed time at the top; an elevation profile card at the bottom whose filled part and cursor
 * follow the flight; when the walk ends the big altitude number swaps to the total ascent. Without an elevation profile only the title block is drawn.
 */
export function createElevationRibbonOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const reader = createRibbonReader(data, durationMs, options)
    const layout = planRibbonLayout(size, options.title !== null && options.title !== '')
    const hasProfile = data.elevationSamples.length > 0 && reader.totalKm > 0
    const profile = hasProfile ? prepareRibbonProfile(layout, data, reader.totalKm) : null
    const official = data.stats.ascentM ?? undefined
    const ascentM = hasAscentTransition(official) ? official : null
    return {
      occupied(ctx) {
        const { card } = layout
        const header = ribbonHeaderArea(ctx, layout, data.stats.durationSec > 0 ? formatShareDuration(data.stats.durationSec) : '', options)
        return profile
          ? [header, {
            left: card.x,
            top: card.y,
            right: card.x + card.width,
            bottom: card.y + card.height,
          }]
          : [header]
      },
      draw(ctx, tMs, { progress }) {
        const reading = reader.readAt(progress, tMs)
        drawRibbonHeader(ctx, layout, reading.elapsedSec, options, size.width)
        if (profile) {
          const ascent = ascentM === null
            ? null
            : {
              totalM: ascentM,
              t: ascentTransitionProgress(tMs, reader.closing.startMs, reader.closing.settledMs) 
            }
          drawRibbonCard(ctx, layout, data, profile, reading, reader.totalKm, ascent, options)
        }
      },
    }
  }
}
