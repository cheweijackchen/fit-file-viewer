import { buildShareStatItems, COLUMN_SUPPLEMENT_PRIORITY, pickSupplementalStat, presentStats } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import { CONTENT_WIDTH, drawStack, fitStatValueSize, MARGIN_X, stackedStatBlock, titleBlock } from './common'

const ROW_GAP = 70
const CENTER_X = MARGIN_X + (CONTENT_WIDTH / 2)

/** Data-only template: four stats stacked vertically, no track. */
export function drawStatsColumn(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const rows = presentStats([items.distance, items.ascent, items.time, pickSupplementalStat(items, COLUMN_SUPPLEMENT_PRIORITY)])
  const valueSize = fitStatValueSize(ctx, options, rows, CONTENT_WIDTH, {
    base: 140,
    min: 56 
  })
  drawStack([
    ...titleBlock(ctx, options, 52, 100),
    ...rows.map((row, i) => ({
      ...stackedStatBlock(ctx, options, row, CENTER_X, valueSize),
      gapAfter: i < rows.length - 1 ? ROW_GAP : 0,
    })),
  ])
}
