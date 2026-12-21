import { formatShareMeters } from '../format'
import { projectElevationProfile } from '../projection'
import type { Box, ElevationSample, ShareDrawOptions } from '../types'
import { CONTENT_WIDTH, MARGIN_X, monoFont } from './common'

const PEAK_RADIUS = 16
const FILL_ALPHA = 0.22

export function drawElevationProfile(
  ctx: CanvasRenderingContext2D,
  samples: ElevationSample[],
  box: Box,
  options: ShareDrawOptions,
) {
  const { points, peak } = projectElevationProfile(samples, box)

  if (points.length > 1) {
    ctx.save()
    ctx.strokeStyle = options.trackColor
    ctx.fillStyle = options.trackColor
    ctx.lineWidth = 8
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    ctx.beginPath()
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.stroke()

    const bottom = box.y + box.height
    ctx.lineTo(points[points.length - 1].x, bottom)
    ctx.lineTo(points[0].x, bottom)
    ctx.closePath()
    ctx.globalAlpha = FILL_ALPHA
    ctx.fill()
    ctx.restore()
  }

  if (peak) {
    ctx.save()
    ctx.fillStyle = options.trackColor
    ctx.beginPath()
    ctx.arc(peak.x, peak.y, PEAK_RADIUS, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = options.textColor

    ctx.font = monoFont(options, 48)
    const label = `${formatShareMeters(peak.elevationM)} m`
    const labelWidth = ctx.measureText(label).width
    // Keep the label inside the content area horizontally.
    const labelX = Math.min(Math.max(peak.x, MARGIN_X + (labelWidth / 2)), MARGIN_X + CONTENT_WIDTH - (labelWidth / 2))
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(label, labelX, peak.y - PEAK_RADIUS - 20)
    ctx.restore()
  }
}
