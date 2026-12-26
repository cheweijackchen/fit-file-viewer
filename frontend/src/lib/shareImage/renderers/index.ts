import { drawCoverPhoto } from '../../shareVideo/background'
import { getTemplateSize } from '../templates'
import {
  type ShareDrawOptions,
  type ShareRenderData,
  type ShareTemplateId,
} from '../types'
import { drawBigNumber } from './drawBigNumber'
import { drawBottomBar, drawBottomBarLandscape } from './drawBottomBar'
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
  bottomBarLandscape: drawBottomBarLandscape,
  elevation: drawElevation,
  trackElevation: drawTrackElevation,
  trackOnly: drawTrackOnly,
}

/**
 * Draws a template onto `canvas`. `scale` < 1 renders a smaller preview using the same
 * coordinates as the full-size template canvas (see `getTemplateSize`). The background stays transparent unless
 * `options.backgroundPhoto` is set.
 */
export function renderShareImage(
  canvas: HTMLCanvasElement,
  templateId: ShareTemplateId,
  data: ShareRenderData,
  options: ShareDrawOptions,
  scale = 1,
) {
  const { width, height } = getTemplateSize(templateId)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is not available')
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, width, height)
  if (options.backgroundPhoto) {
    drawCoverPhoto(ctx, options.backgroundPhoto, {
      width,
      height,
    })
  }
  DRAW_FUNCTIONS[templateId](ctx, data, options)
}
