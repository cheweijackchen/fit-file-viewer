import type { LocalPoint } from './geo'
import type { VideoContext2D } from '../types'

const PADDING_RATIO = 0.18

interface Params {
  width: number;
  height: number;
  samples: readonly LocalPoint[];
  background: string;
  routeColor: string;
  lineWidth: number;
}

/** Map-free stand-in for carousel thumbnails and the moment before the WebGL map is ready. */
export function drawRouteThumbnail(ctx: VideoContext2D, { width, height, samples, background, routeColor, lineWidth }: Params): void {
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)
  if (samples.length < 2) {
    return
  }
  const xs = samples.map(p => p.x)
  const ys = samples.map(p => p.y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const spanX = Math.max(Math.max(...xs) - minX, 1)
  const spanY = Math.max(Math.max(...ys) - minY, 1)
  const boxWidth = width * (1 - (PADDING_RATIO * 2))
  const boxHeight = height * (1 - (PADDING_RATIO * 2))
  const scale = Math.min(boxWidth / spanX, boxHeight / spanY)
  const offsetX = (width - (spanX * scale)) / 2
  const offsetY = (height - (spanY * scale)) / 2

  ctx.save()
  ctx.lineWidth = lineWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = routeColor
  ctx.beginPath()
  samples.forEach((p, i) => {
    const x = offsetX + ((p.x - minX) * scale)
    // North is up.
    const y = height - (offsetY + ((p.y - minY) * scale))
    if (i === 0) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
  })
  ctx.stroke()
  ctx.restore()
}
