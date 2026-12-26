import { buildShareStatItems, presentStats } from '../statItems'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import {
  CONTENT_WIDTH,
  drawStack,
  fitStatValueSize,
  MARGIN_X,
  stackedStatBlock,
  titleBlock,
  trackBlock,
} from './common'

const TRACK_MAX_HEIGHT = 850
const ROW_GAP = 56
const CENTER_X = MARGIN_X + (CONTENT_WIDTH / 2)

export function drawTrackStatsColumn(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const items = buildShareStatItems(data.stats, options.labels)
  const rows = presentStats([items.distance, items.ascent, items.time])
  const valueSize = fitStatValueSize(ctx, options, rows, CONTENT_WIDTH, {
    base: 120,
    min: 56 
  })
  drawStack([
    ...titleBlock(ctx, options),
    {
      ...trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
      gapAfter: 60 
    },
    ...rows.map((row, i) => ({
      ...stackedStatBlock(ctx, options, row, CENTER_X, valueSize),
      gapAfter: i < rows.length - 1 ? ROW_GAP : 0,
    })),
  ])
}
