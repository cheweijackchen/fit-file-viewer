import { evenlySpacedCenters } from '../layout'
import { buildShareStatItems, GRID_SUPPLEMENT_PRIORITY, pickSupplementalStat } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import { CONTENT_WIDTH, drawStack, fitStatValueSize, MARGIN_X, statRowBlock, titleBlock, trackBlock } from './common'

const TRACK_MAX_HEIGHT = 1000
const COLUMNS = 2
const ROW_GAP = 70

export function drawTrackStatsGrid(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const cells = [items.distance, items.ascent, items.time, pickSupplementalStat(items, GRID_SUPPLEMENT_PRIORITY)]
  const centers = evenlySpacedCenters(COLUMNS, MARGIN_X, CONTENT_WIDTH)
  const valueSize = fitStatValueSize(ctx, options, cells, CONTENT_WIDTH / COLUMNS)
  drawStack([
    ...titleBlock(ctx, options),
    {
      ...trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
      gapAfter: 70 
    },
    {
      ...statRowBlock(ctx, options, cells.slice(0, COLUMNS), centers, valueSize),
      gapAfter: ROW_GAP 
    },
    statRowBlock(ctx, options, cells.slice(COLUMNS), centers, valueSize),
  ])
}
