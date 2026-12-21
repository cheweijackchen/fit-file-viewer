import { measureTrack } from '../projection'
import { buildShareStatItems, COLUMN_SUPPLEMENT_PRIORITY, pickSupplementalStat } from '../statItems'
import { SHARE_CANVAS_HEIGHT, type ShareDrawOptions, type ShareRenderData } from '../types'
import {
  CONTENT_WIDTH,
  drawStack,
  drawTrack,
  fitStatValueSize,
  MARGIN_X,
  stackedStatBlock,
  titleBlock,
  TRACK_METRICS,
  withTextShadow,
} from './common'

const TRACK_MAX_HEIGHT = 1700
const CENTER_X = MARGIN_X + (CONTENT_WIDTH / 2)
const TITLE_GAP = 70
const ROW_GAP = 36

/** The track fills the canvas as a backdrop; stats are listed top-down over it, centered in the middle of the canvas. */
export function drawTrackOverlay(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const size = measureTrack(data.trackPoints, CONTENT_WIDTH, TRACK_MAX_HEIGHT, TRACK_METRICS.padding)
  drawTrack(ctx, data.trackPoints, {
    x: MARGIN_X + ((CONTENT_WIDTH - size.width) / 2),
    y: (SHARE_CANVAS_HEIGHT - size.height) / 2,
    width: size.width,
    height: size.height,
  }, options)

  const items = buildShareStatItems(data.stats, options.labels)
  const rows = [
    items.distance,
    items.ascent,
    items.time,
    ...(items.avgSpeed ? [items.avgSpeed] : []),
    pickSupplementalStat(items, COLUMN_SUPPLEMENT_PRIORITY),
  ]
  const valueSize = fitStatValueSize(ctx, options, rows, CONTENT_WIDTH, {
    base: 96,
    min: 48
  })
  drawStack([
    ...titleBlock(ctx, options, 52, TITLE_GAP),
    ...rows.map((row, i) => ({
      ...stackedStatBlock(ctx, options, row, CENTER_X, valueSize),
      gapAfter: i < rows.length - 1 ? ROW_GAP : 0,
    })),
  ].map(block => withTextShadow(ctx, options, block)), ROW_GAP)
}
