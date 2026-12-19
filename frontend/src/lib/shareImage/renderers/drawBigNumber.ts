import { fitFontSize, formatShareDistanceKm, formatShareDuration, formatShareMeters } from '../format'
import type { ShareDrawOptions, ShareRenderData } from '../types'
import {
  CONTENT_WIDTH,
  drawCenteredText,
  drawStack,
  fitStatValueSize,
  MARGIN_X,
  monoFont,
  stackedStatBlock,
  titleBlock,
} from './common'

const CENTER_X = MARGIN_X + (CONTENT_WIDTH / 2)
const SUBLINE_CAP_RATIO = 0.8

/** One huge distance number, a small line with ascent and time underneath. */
export function drawBigNumber(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const { stats } = data
  const distance = {
    value: formatShareDistanceKm(stats.distanceKm),
    unit: 'km',
    label: options.labels.distance,
  }
  const valueSize = fitStatValueSize(ctx, options, [distance], CONTENT_WIDTH, {
    base: 300,
    min: 120 
  })

  const subline = `+${formatShareMeters(stats.ascentM)} m  ·  ${formatShareDuration(stats.durationSec)}`
  const sublineSize = fitFontSize(subline, CONTENT_WIDTH, 60, 32, (text, size) => {
    ctx.font = monoFont(options, size)
    return ctx.measureText(text).width
  })

  drawStack([
    {
      ...stackedStatBlock(ctx, options, distance, CENTER_X, valueSize),
      gapAfter: 50 
    },
    {
      height: Math.round(sublineSize * SUBLINE_CAP_RATIO) + 10,
      gapAfter: 110,
      draw: y => drawCenteredText(
        ctx,
        options,
        subline,
        y + Math.round(sublineSize * SUBLINE_CAP_RATIO),
        monoFont(options, sublineSize),
        0.9,
      ),
    },
    ...titleBlock(ctx, options, 52, 0),
  ])
}
