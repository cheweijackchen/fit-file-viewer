import { evenlySpacedCenters } from '../layout'
import { buildShareStatItems, presentStats } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import {
  CONTENT_WIDTH,
  drawStack,
  fitStatValueSize,
  MARGIN_X,
  statRowBlock,
  titleBlock,
  trackBlock,
} from './common'
import { drawElevationProfile } from './drawElevationProfile'

const TRACK_MAX_HEIGHT = 800
const PROFILE_HEIGHT = 300
// The peak label is drawn above the profile box.
const PEAK_LABEL_ROOM = 90

export function drawTrackElevation(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const columns = presentStats([items.distance, items.ascent, items.time])
  const valueSize = fitStatValueSize(ctx, options, columns, CONTENT_WIDTH / columns.length)
  drawStack([
    ...titleBlock(ctx, options),
    {
      ...trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
      gapAfter: 30 
    },
    {
      height: PEAK_LABEL_ROOM + PROFILE_HEIGHT,
      draw: y => drawElevationProfile(ctx, data.elevationSamples, {
        x: MARGIN_X,
        y: y + PEAK_LABEL_ROOM,
        width: CONTENT_WIDTH,
        height: PROFILE_HEIGHT,
      }, options),
    },
    ...(columns.length > 0
      ? [statRowBlock(ctx, options, columns, evenlySpacedCenters(columns.length, MARGIN_X, CONTENT_WIDTH), valueSize)]
      : []),
  ])
}
