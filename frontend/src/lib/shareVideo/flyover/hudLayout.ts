import { FLYOVER_MARKER_SCREEN_Y } from './constants'

/** The design is drawn on a 405 x 720 phone screen; every length below is in those units, scaled to the real frame. */
const DESIGN_WIDTH = 405
const MARGIN = 14

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HudLayout {
  /** Frame width / design width: multiply a design length by this. */
  unit: number;
  compass: {
    centerX: number;
    /** Horizontal half width of the band. */
    halfWidth: number;
    /** Baseline of the line the ticks stand on. */
    lineY: number;
    /** Letters sit on this baseline above the ticks. */
    labelBaseline: number;
    majorTick: number;
    minorTick: number;
    /** Heading the band shows on each side, and what a degree is in canvas units. */
    halfSpanDeg: number;
    pxPerDeg: number;
    pointer: { apexY: number; baseY: number; halfWidth: number; };
    readout: Rect;
  };
  altitude: {
    tape: Rect;
    /** Right edge the tick marks grow from; numbers are right-aligned left of the long ticks. */
    unitLabelBaseline: number;
    /** Canvas units per meter of altitude, and the altitude step of the ticks. */
    pxPerMeter: number;
    stepM: number;
    labelEvery: number;
    readout: Rect;
  };
  distance: {
    bar: Rect;
    unitLabelBaseline: number;
  };
  marker: {
    centerX: number;
    centerY: number;
    half: number;
    arm: number;
  };
  readouts: Rect;
}

/**
 * Where every HUD element sits in a frame of `width` x `height` (9:16 like the design).
 * `markerScreenY` = where the camera keeps the moving point, as a share of the frame height.
 */
export function computeHudLayout(size: { width: number; height: number; }, markerScreenY = FLYOVER_MARKER_SCREEN_Y): HudLayout {
  const u = size.width / DESIGN_WIDTH
  const halfWidth = 150 * u
  const halfSpanDeg = 60
  const tape: Rect = {
    x: MARGIN * u,
    y: 230 * u,
    width: 62 * u,
    height: 380 * u 
  }
  const readoutHeight = 32 * u
  const barWidth = 10 * u
  const gridHeight = 50 * u
  return {
    unit: u,
    compass: {
      centerX: size.width / 2,
      halfWidth,
      lineY: 40 * u,
      labelBaseline: 20 * u,
      majorTick: 14 * u,
      minorTick: 8 * u,
      halfSpanDeg,
      pxPerDeg: halfWidth / halfSpanDeg,
      pointer: {
        apexY: 44 * u,
        baseY: 54 * u,
        halfWidth: 6 * u 
      },
      readout: {
        x: (size.width / 2) - (44 * u),
        y: 62 * u,
        width: 88 * u,
        height: 24 * u,
      },
    },
    altitude: {
      tape,
      unitLabelBaseline: tape.y - (10 * u),
      pxPerMeter: 2 * u,
      stepM: 10,
      labelEvery: 2,
      readout: {
        x: tape.x,
        y: tape.y + (tape.height / 2) - (readoutHeight / 2),
        width: tape.width,
        height: readoutHeight,
      },
    },
    distance: {
      bar: {
        x: size.width - (MARGIN * u) - barWidth,
        y: 230 * u,
        width: barWidth,
        height: 380 * u,
      },
      unitLabelBaseline: (230 - 10) * u,
    },
    marker: {
      centerX: size.width / 2,
      centerY: size.height * markerScreenY,
      half: 24 * u,
      arm: 8 * u,
    },
    readouts: {
      x: MARGIN * u,
      y: size.height - (20 * u) - gridHeight,
      width: size.width - (2 * MARGIN * u),
      height: gridHeight,
    },
  }
}

/** `count` equal cells side by side inside `rect`, with a 1-unit gap line between them. */
export function splitCells(rect: Rect, count: number, gap: number): Rect[] {
  if (count <= 0) {
    return []
  }
  const width = (rect.width - (gap * (count - 1))) / count
  return Array.from({ length: count }, (_, i) => ({
    x: rect.x + (i * (width + gap)),
    y: rect.y,
    width,
    height: rect.height 
  }))
}
