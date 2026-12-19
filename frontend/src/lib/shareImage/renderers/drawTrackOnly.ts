import type { ShareDrawOptions, ShareRenderData } from '../types'
import { type Block, drawCenteredText, drawStack, textFont, trackBlock } from './common'

const TRACK_MAX_HEIGHT = 1500
const TITLE_SIZE = 64

export function drawTrackOnly(ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) {
  const title = options.title
  const titleBlocks: Block[] = title
    ? [{
      height: TITLE_SIZE,
      draw: y => drawCenteredText(ctx, options, title, y + TITLE_SIZE - 8, textFont(options, 700, TITLE_SIZE)),
    }]
    : []
  drawStack([
    {
      ...trackBlock(ctx, data.trackPoints, TRACK_MAX_HEIGHT, options),
      gapAfter: 60 
    },
    ...titleBlocks,
  ])
}
