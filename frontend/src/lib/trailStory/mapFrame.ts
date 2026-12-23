import type { VideoContext2D } from '@/lib/shareVideo/types'

/**
 * Runs `draw` and reports whether it put the map on the frame. The flyover renderer draws a placeholder until its map
 * exists and has no signal for the switch, so this watches for the full-frame copy of the map canvas
 * (`drawImage(map, 0, 0, w, h, 0, 0, size.width, size.height)`); mapFrame.vitest.test.ts pins that call down.
 */
export function drawAndDetectMap(ctx: VideoContext2D, size: { width: number; height: number; }, draw: () => void): boolean {
  const original = ctx.drawImage
  let mapDrawn = false
  ctx.drawImage = ((...args: unknown[]) => {
    if (args.length === 9 && args[5] === 0 && args[6] === 0 && args[7] === size.width && args[8] === size.height) {
      mapDrawn = true
    }
    Reflect.apply(original, ctx, args)
  }) as typeof ctx.drawImage
  try {
    draw()
  } finally {
    ctx.drawImage = original
  }
  return mapDrawn
}
