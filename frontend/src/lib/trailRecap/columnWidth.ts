/** The column is wider while the settings share it with the picture; each width is chosen and kept on its own. */
export type ColumnMode = 'preview' | 'adjust'

export interface WidthRange {
  min: number;
  max: number;
}

export const DEFAULT_COLUMN_WIDTHS: Record<ColumnMode, number> = {
  preview: 432,
  adjust: 640,
}
export const COLUMN_LIMITS: Record<ColumnMode, WidthRange> = {
  preview: {
    min: 336,
    max: 720,
  },
  adjust: {
    min: 336,
    max: 960,
  },
}
/** What stays for the template wall: two thumbnails with their gap, the padding and a scrollbar. */
export const MIN_WALL_WIDTH = 440

/** The widths that leave the wall enough room; the column keeps its minimum in any case. */
export function getColumnRange(mode: ColumnMode, containerWidth: number): WidthRange {
  const { min, max } = COLUMN_LIMITS[mode]
  return {
    min,
    max: Math.max(min, Math.min(max, containerWidth - MIN_WALL_WIDTH)),
  }
}

export function clampColumnWidth(mode: ColumnMode, width: number, containerWidth: number): number {
  const { min, max } = getColumnRange(mode, containerWidth)
  return Math.round(Math.min(max, Math.max(min, width)))
}

/** A stored width; null when it is missing or no width this page would have stored. */
export function parseColumnWidth(mode: ColumnMode, stored: string | null): number | null {
  if (!stored?.trim()) {
    return null
  }
  const { min, max } = COLUMN_LIMITS[mode]
  const width = Number(stored)
  return Number.isFinite(width) && width >= min && width <= max ? width : null
}
