import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { createOverlaySampler } from './flyoverOverlayKit'
import { hudFraming } from './framing'
import { drawHud } from './hudDraw'
import { computeHudLayout, hudAreas } from './hudLayout'
import { hudVisibility } from './hudMath'
import { createHudReadings } from './hudState'

/**
 * Flight-instrument HUD over the flyover: altitude tape, compass band, distance bar, a frame around the moving point and
 * three readouts. Everything follows the flight; the compass leaves with the top-down view and the marker frame is only
 * there while the point is at its fixed spot (the travel), the rest stays. At the end the live readouts turn into the
 * activity averages (the carousel thumbnail is the last frame).
 */
export function createFlyoverHudOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const sampler = createOverlaySampler(data, durationMs, options)
    // The overhead camera has no aim offset, so the point sits in the middle of the frame.
    const layout = computeHudLayout(size, options.cameraMode === 'overhead' ? 0.5 : hudFraming(size, options).markerScreenY)
    const readingsAt = createHudReadings(data, options, sampler)
    // Without distance there is no profile, but the timeline can still have the altitude for the tape.
    const hasAltitude = data.elevationSamples.length > 0 || (data.timeline ?? []).some(p => p.altitudeM !== null)
    const hasDistance = data.stats.distanceKm > 0
    return {
      occupied: (_ctx, tMs) => hudAreas(layout, hudVisibility(tMs, sampler.segments), hasAltitude, hasDistance),
      draw(ctx, tMs, { progress, bearingDeg, markerAlpha }) {
        const visibility = hudVisibility(tMs, sampler.segments)
        if (visibility.base <= 0) {
          return
        }
        drawHud({
          ctx,
          layout,
          readings: readingsAt(tMs, progress),
          bearingDeg,
          markerAlpha,
          visibility,
          options,
          frameWidth: size.width,
        })
      },
    }
  }
}
