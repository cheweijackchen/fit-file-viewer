/** Centers of `count` equal cells laid out along an axis starting at `start` with total `length`. */
export function evenlySpacedCenters(count: number, start: number, length: number): number[] {
  return Array.from({ length: count }, (_, i) => start + ((length / count) * (i + 0.5)))
}

/**
 * Stacks blocks top to bottom with `gap` between them (a number, or one gap per boundary) and
 * centers the whole group vertically in `canvasHeight`. Returns the top y of each block. A group
 * taller than the canvas starts at 0 instead of overflowing upwards.
 */
export function stackBlocks(heights: number[], gap: number | number[], canvasHeight: number): number[] {
  const gaps = heights.slice(1).map((_, i) => (typeof gap === 'number' ? gap : (gap[i] ?? 0)))
  const total = heights.reduce((sum, h) => sum + h, 0) + gaps.reduce((sum, g) => sum + g, 0)
  let y = Math.max(0, (canvasHeight - total) / 2)
  return heights.map((height, i) => {
    const top = y
    y += height + (gaps[i] ?? 0)
    return top
  })
}

/** Tops of blocks stacked downwards from `top` with the given gaps (a number, or one per boundary). */
export function stackFromTop(heights: number[], gap: number | number[], top: number): number[] {
  let y = top
  return heights.map((height, i) => {
    const blockTop = y
    y += height + (typeof gap === 'number' ? gap : (gap[i] ?? 0))
    return blockTop
  })
}
