import { BEAT_PEAK, BEAT_TROUGH } from './pulseWave'
import { frameUnit, isPortrait } from '../videoSize'

/** The design is drawn on a 405-wide frame; everything scales by `frame width / 405`. */
export const PULSE_DESIGN_WIDTH = 405
const MARGIN = 22
const ZONE_GAP = 4
const ZONE_HEIGHT = 6
const ZONE_HEIGHT_ACTIVE = 10
const ROW_GAP = 14
/** Space between the end of the trace and the right edge of the block. */
const ECG_END_GAP = 29
/** Vertical sizes of the bottom block; square and landscape frames are too short for the 9:16 ones. */
const PORTRAIT_BLOCK = {
  zoneBottom: 112,
  ecgBottom: 26,
  ecgHeight: 70,
  scrimHeight: 300,
  valueSize: 64,
  heartSize: 30,
}
const WIDE_BLOCK = {
  zoneBottom: 74,
  ecgBottom: 22,
  ecgHeight: 40,
  scrimHeight: 200,
  valueSize: 48,
  heartSize: 24,
}
/** Width of the block in a landscape frame, where it sits in the bottom left corner. */
const LANDSCAPE_BLOCK_WIDTH = 320

/** Scroll speed of the strip in design units per second. */
export const PULSE_SCROLL_SPEED = 190
/** Distance between trace samples in design units. */
export const PULSE_TRACE_STEP = 0.8

export interface PulseLayout {
  scale: number;
  scrimTop: number;
  title: { x: number; baseline: number; size: number; };
  subtitle: { x: number; baseline: number; size: number; };
  heart: { x: number; y: number; size: number; };
  /** `x` of the big number when the heart icon is shown (`plainX` otherwise). */
  value: { x: number; plainX: number; baseline: number; size: number; unitSize: number; unitGap: number; };
  pill: { right: number; top: number; height: number; padX: number; size: number; };
  caption: { right: number; baseline: number; size: number; maxWidth: number; };
  zones: { x: number; bottom: number; cellWidth: number; gap: number; height: number; activeHeight: number; radius: number; };
  ecg: { baselineY: number; endX: number; peak: number; trough: number; lineWidth: number; dotRadius: number; glowRadius: number; step: number; speed: number; gain: number; };
}

/** Positions of every overlay element, bottom-anchored like the design; pure in the frame size. */
export function planPulseLayout(size: { width: number; height: number; }): PulseLayout {
  const s = frameUnit(size, PULSE_DESIGN_WIDTH)
  const H = size.height / s
  const block = isPortrait(size) ? PORTRAIT_BLOCK : WIDE_BLOCK
  const width = size.width > size.height ? LANDSCAPE_BLOCK_WIDTH : PULSE_DESIGN_WIDTH
  const rowBottom = H - block.zoneBottom - ZONE_HEIGHT_ACTIVE - ROW_GAP
  const ecgTop = H - block.ecgBottom - block.ecgHeight
  const rightEdge = width - MARGIN
  // The trace keeps the shape of its beats in a lower strip.
  const gain = block.ecgHeight / PORTRAIT_BLOCK.ecgHeight
  return {
    scale: s,
    scrimTop: (H - block.scrimHeight) * s,
    title: {
      x: MARGIN * s,
      baseline: (MARGIN + 21) * s,
      size: 22 * s 
    },
    subtitle: {
      x: MARGIN * s,
      baseline: (MARGIN + 26 + 4 + 11) * s,
      size: 12 * s 
    },
    heart: {
      x: MARGIN * s,
      y: (rowBottom - 14 - block.heartSize) * s,
      size: block.heartSize * s 
    },
    value: {
      x: (MARGIN + block.heartSize + 10) * s,
      plainX: MARGIN * s,
      baseline: (rowBottom - 9) * s,
      size: block.valueSize * s,
      unitSize: 14 * s,
      unitGap: 10 * s,
    },
    pill: {
      right: rightEdge * s,
      top: (rowBottom - 44) * s,
      height: 22 * s,
      padX: 10 * s,
      size: 13 * s,
    },
    caption: {
      right: rightEdge * s,
      baseline: (rowBottom - 7) * s,
      size: 12 * s,
      maxWidth: 190 * s,
    },
    zones: {
      x: MARGIN * s,
      bottom: (H - block.zoneBottom) * s,
      cellWidth: ((width - (2 * MARGIN) - (4 * ZONE_GAP)) / 5) * s,
      gap: ZONE_GAP * s,
      height: ZONE_HEIGHT * s,
      activeHeight: ZONE_HEIGHT_ACTIVE * s,
      radius: 2 * s,
    },
    ecg: {
      baselineY: (ecgTop + (block.ecgHeight / 2)) * s,
      endX: (width - ECG_END_GAP) * s,
      peak: BEAT_PEAK * gain * s,
      trough: BEAT_TROUGH * gain * s,
      lineWidth: 2.2 * s,
      dotRadius: 4 * s,
      glowRadius: 9 * s,
      step: PULSE_TRACE_STEP * s,
      speed: PULSE_SCROLL_SPEED * s,
      gain,
    },
  }
}
