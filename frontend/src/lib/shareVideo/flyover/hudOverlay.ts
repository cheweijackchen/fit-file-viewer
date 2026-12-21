import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { createOverlaySampler } from './flyoverOverlayKit'
import { drawHud } from './hudDraw'
import { computeHudLayout } from './hudLayout'
import { hudVisibility } from './hudMath'
import { resolveHudReadings } from './hudState'

/**
 * Flight-instrument HUD over the flyover: altitude tape, compass band, distance bar, a frame around the moving point and
 * three readouts. Everything follows the flight; the compass and the marker frame leave with the top-down view, the rest
 * stays and shows the final values (the carousel thumbnail is the last frame).
 */
export function createFlyoverHudOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const sampler = createOverlaySampler(data, durationMs)
    const layout = computeHudLayout(size)
    return {
      draw(ctx, tMs, { progress, bearingDeg }) {
        const visibility = hudVisibility(tMs, sampler.segments)
        if (visibility.base <= 0) {
          return
        }
        drawHud({
          ctx,
          layout,
          readings: resolveHudReadings(data, options.labels, progress, sampler.sampleAt(progress)),
          bearingDeg,
          visibility,
          options,
          frameWidth: size.width,
        })
      },
    }
  }
}
