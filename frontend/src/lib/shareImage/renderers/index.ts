import {
  SHARE_CANVAS_HEIGHT,
  SHARE_CANVAS_WIDTH,
  type ShareDrawOptions,
  type ShareRenderData,
  type ShareTemplateId,
} from '../types'
import { drawBigNumber } from './drawBigNumber'
import { drawBottomBar } from './drawBottomBar'
import { drawElevation } from './drawElevation'
import { drawStatsColumn } from './drawStatsColumn'
import { drawTrackElevation } from './drawTrackElevation'
import { drawTrackOnly } from './drawTrackOnly'
import { drawTrackOverlay } from './drawTrackOverlay'
import { drawTrackStats } from './drawTrackStats'
import { drawTrackStatsColumn } from './drawTrackStatsColumn'
import { drawTrackStatsGrid } from './drawTrackStatsGrid'

type DrawFn = (ctx: CanvasRenderingContext2D, data: ShareRenderData, options: ShareDrawOptions) => void

const DRAW_FUNCTIONS: Record<ShareTemplateId, DrawFn> = {
  trackStats: drawTrackStats,
  trackStatsColumn: drawTrackStatsColumn,
  trackStatsGrid: drawTrackStatsGrid,
  trackOverlay: drawTrackOverlay,
  statsColumn: drawStatsColumn,
  bigNumber: drawBigNumber,
  bottomBar: drawBottomBar,
  elevation: drawElevation,
  trackElevation: drawTrackElevation,
  trackOnly: drawTrackOnly,
}

/**
 * Draws a template onto `canvas`. `scale` < 1 renders a smaller preview using the same
 * 1080×1920 coordinates. The background is never filled, so the output stays transparent.
 */
export function renderShareImage(
  canvas: HTMLCanvasElement,
  templateId: ShareTemplateId,
  data: ShareRenderData,
  options: ShareDrawOptions,
  scale = 1,
) {
  canvas.width = Math.round(SHARE_CANVAS_WIDTH * scale)
  canvas.height = Math.round(SHARE_CANVAS_HEIGHT * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, SHARE_CANVAS_WIDTH, SHARE_CANVAS_HEIGHT)
  DRAW_FUNCTIONS[templateId](ctx, data, options)
}
