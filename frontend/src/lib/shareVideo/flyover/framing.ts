import { STATS_LAYOUTS, resolveStatsPlacement } from '../statsPosition'
import type { ShareVideoOptions } from '../types'
import { isPortrait, type VideoSize } from '../videoSize'

/** Shares (0..1) of the frame, from each edge. */
export interface FrameInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface FlyoverFraming {
  /** Where the camera keeps the moving point (share of the frame height); absent = the camera's default. */
  markerScreenY?: number;
  /** The part of the frame the overlay leaves free, where the whole-route shots put the route; absent = all of it. */
  safeArea?: FrameInsets;
}

export type FlyoverFramingRule = (size: VideoSize, options: ShareVideoOptions) => FlyoverFraming

/** Room the credits take at the bottom, and a little air at the top. */
const BARE: FrameInsets = {
  top: 0.07,
  right: 0,
  bottom: 0.09,
  left: 0,
}

function framing(markerScreenY: number, insets: Partial<FrameInsets>): FlyoverFraming {
  return {
    markerScreenY,
    safeArea: {
      ...BARE,
      ...insets,
    },
  }
}

/**
 * Each rule only applies to square and landscape frames: a 9:16 frame keeps the camera it has always had. The figures
 * follow the overlay layouts.
 */
function wideRule(rule: (landscape: boolean, options: ShareVideoOptions) => FlyoverFraming): FlyoverFramingRule {
  return (size, options) => (isPortrait(size) ? {} : rule(size.width > size.height, options))
}

export const bareFraming = wideRule(() => framing(0.6, {}))

export const statsFraming = wideRule((landscape, options) => {
  const { arrangement, position } = resolveStatsPlacement(STATS_LAYOUTS, options.statsArrangement, options.statsPosition)
  const titleTop = options.title ? 0.16 : BARE.top
  if (arrangement === 'column') {
    const side = landscape ? 0.2 : 0.28
    const right = position === 'topRight' || position === 'bottomRight'
    return framing(0.6, {
      top: titleTop,
      ...(right ? { right: side } : { left: side }),
    })
  }
  return position === 'top'
    ? framing(0.62, { top: options.title ? 0.3 : 0.23 })
    : framing(0.58, {
      top: titleTop,
      bottom: 0.2,
    })
})

export const elevationFraming = wideRule(landscape => (landscape
  ? framing(0.6, { left: 0.43 })
  : framing(0.48, {
    top: 0.19,
    bottom: 0.43,
  })))

export const hudFraming = wideRule(landscape => framing(0.58, {
  top: 0.23,
  bottom: 0.18,
  left: landscape ? 0.11 : 0.18,
  right: landscape ? 0.11 : 0.19,
}))

export const pulseFraming = wideRule(landscape => (landscape
  ? framing(0.6, { left: 0.44 })
  : framing(0.5, {
    top: 0.21,
    bottom: 0.37,
  })))

export const broadcastFraming = wideRule(landscape => framing(0.55, {
  top: 0.15,
  bottom: 0.27,
  right: landscape ? 0.16 : 0.27,
}))
