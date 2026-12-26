import { evenlySpacedCenters } from '../layout'
import { buildShareStatItems, presentStats } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import { CONTENT_WIDTH, drawStack, fitStatValueSize, MARGIN_X, statRowBlock, titleBlock, trackBlock } from './common'

const TRACK_MAX_HEIGHT = 1250

export function drawTrackStats(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const columns = presentStats([items.distance, items.ascent, items.time])
  const valueSize = fitStatValueSize(ctx, options, columns, CONTENT_WIDTH / columns.length)
  drawStack([
    ...titleBlock(ctx, options),
    trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
    ...(columns.length > 0
      ? [statRowBlock(ctx, options, columns, evenlySpacedCenters(columns.length, MARGIN_X, CONTENT_WIDTH), valueSize)]
      : []),
  ])
}
