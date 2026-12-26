import { evenlySpacedCenters } from '../layout'
import { buildShareStatItems, GRID_SUPPLEMENT_PRIORITY, pickSupplementalStat, presentStats } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import { CONTENT_WIDTH, drawStack, fitStatValueSize, MARGIN_X, statRowBlock, titleBlock, trackBlock } from './common'

const TRACK_MAX_HEIGHT = 1000
const COLUMNS = 2
const ROW_GAP = 70

export function drawTrackStatsGrid(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const cells = presentStats([items.distance, items.ascent, items.time, pickSupplementalStat(items, GRID_SUPPLEMENT_PRIORITY)])
  // A last row with a single cell centers it.
  const rows = Array.from({ length: Math.ceil(cells.length / COLUMNS) }, (_, i) => cells.slice(i * COLUMNS, (i + 1) * COLUMNS))
  const valueSize = fitStatValueSize(ctx, options, cells, CONTENT_WIDTH / COLUMNS)
  drawStack([
    ...titleBlock(ctx, options),
    {
      ...trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
      gapAfter: 70 
    },
    ...rows.map(row => ({
      ...statRowBlock(ctx, options, row, evenlySpacedCenters(row.length, MARGIN_X, CONTENT_WIDTH), valueSize),
      gapAfter: ROW_GAP,
    })),
  ])
}
