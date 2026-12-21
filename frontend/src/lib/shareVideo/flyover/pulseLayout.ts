import { BEAT_PEAK, BEAT_TROUGH } from './pulseWave'

/** The design is drawn on a 405-wide frame; everything scales by `frame width / 405`. */
export const PULSE_DESIGN_WIDTH = 405
const MARGIN = 22
const ZONE_GAP = 4
const ZONE_HEIGHT = 6
const ZONE_HEIGHT_ACTIVE = 10
const ZONE_BOTTOM = 112
const ROW_GAP = 14
const ECG_BOTTOM = 26
const ECG_HEIGHT = 70
const ECG_END = 376
const SCRIM_HEIGHT = 300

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
  ecg: { baselineY: number; endX: number; peak: number; trough: number; lineWidth: number; dotRadius: number; glowRadius: number; step: number; speed: number; };
}

/** Positions of every overlay element, bottom-anchored like the design; pure in the frame size. */
export function planPulseLayout(size: { width: number; height: number; }): PulseLayout {
  const s = size.width / PULSE_DESIGN_WIDTH
  const H = size.height / s
  const rowBottom = H - ZONE_BOTTOM - ZONE_HEIGHT_ACTIVE - ROW_GAP
  const ecgTop = H - ECG_BOTTOM - ECG_HEIGHT
  const rightEdge = PULSE_DESIGN_WIDTH - MARGIN
  return {
    scale: s,
    scrimTop: (H - SCRIM_HEIGHT) * s,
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
      y: (rowBottom - 44) * s,
      size: 30 * s 
    },
    value: {
      x: (MARGIN + 30 + 10) * s,
      plainX: MARGIN * s,
      baseline: (rowBottom - 9) * s,
      size: 64 * s,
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
      bottom: (H - ZONE_BOTTOM) * s,
      cellWidth: ((PULSE_DESIGN_WIDTH - (2 * MARGIN) - (4 * ZONE_GAP)) / 5) * s,
      gap: ZONE_GAP * s,
      height: ZONE_HEIGHT * s,
      activeHeight: ZONE_HEIGHT_ACTIVE * s,
      radius: 2 * s,
    },
    ecg: {
      baselineY: (ecgTop + (ECG_HEIGHT / 2)) * s,
      endX: ECG_END * s,
      peak: BEAT_PEAK * s,
      trough: BEAT_TROUGH * s,
      lineWidth: 2.2 * s,
      dotRadius: 4 * s,
      glowRadius: 9 * s,
      step: PULSE_TRACE_STEP * s,
      speed: PULSE_SCROLL_SPEED * s,
    },
  }
}
