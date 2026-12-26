import { SHEET_FLICK_VELOCITY } from '../bottomSheet'

/** How much of the phone screen the settings take, from least to most. */
export const SHEET_STAGES = ['low', 'half', 'tall'] as const
export type SheetStage = typeof SHEET_STAGES[number]
export type SheetStageHeights = Record<SheetStage, number>

interface HeightInput {
  /** Height of the whole screen area (px). */
  container: number;
  /** Handle and title row, which always stay in view. */
  header: number;
  /** What the picture and its playbar need at least. */
  preview: number;
}

export function getSheetHeights({ container, header, preview }: HeightInput): SheetStageHeights {
  const tall = Math.max(header, Math.round(container - preview))
  return {
    low: header,
    half: Math.min(tall, Math.max(header, Math.round(container / 2))),
    tall,
  }
}

export function clampSheetHeight(height: number, { low, tall }: SheetStageHeights): number {
  return Math.min(tall, Math.max(low, height))
}

interface ResolveInput {
  /** Where the sheet was let go. */
  height: number;
  /** Positive = downward (px/ms). */
  velocityY: number;
  heights: SheetStageHeights;
}

/** The stage a released sheet settles on: a flick goes on to the next one, a slow drag to the nearest. */
export function resolveSheetStage({ height, velocityY, heights }: ResolveInput): SheetStage {
  if (Math.abs(velocityY) >= SHEET_FLICK_VELOCITY) {
    return velocityY > 0
      ? SHEET_STAGES.findLast(stage => heights[stage] < height) ?? 'low'
      : SHEET_STAGES.find(stage => heights[stage] > height) ?? 'tall'
  }
  return SHEET_STAGES.reduce((nearest, stage) => (
    Math.abs(heights[stage] - height) < Math.abs(heights[nearest] - height) ? stage : nearest
  ))
}

/** One stage up or down; stays at either end. */
export function stepSheetStage(stage: SheetStage, step: 1 | -1): SheetStage {
  return SHEET_STAGES[SHEET_STAGES.indexOf(stage) + step] ?? stage
}

/** The stage a press of the handle leads to: upwards, then from the top back down. */
export function cycleSheetStage(stage: SheetStage): SheetStage {
  return SHEET_STAGES[(SHEET_STAGES.indexOf(stage) + 1) % SHEET_STAGES.length]
}
