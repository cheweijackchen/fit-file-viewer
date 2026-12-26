import { FLYOVER_MARKER_SCREEN_Y } from './constants'
import type { HudVisibility } from './hudMath'
import type { Rect as Area } from './labelLayout'
import { frameUnit, isPortrait } from '../videoSize'

/** The design is drawn on a 405 x 720 phone screen; every length below is in those units, scaled to the real frame. */
const DESIGN_WIDTH = 405
const MARGIN = 14
/** The altitude tape and the distance bar: shorter in square and landscape frames, between the compass and the readouts. */
const PORTRAIT_SCALES = {
  y: 230,
  height: 380,
}
const WIDE_SCALES = {
  y: 110,
  height: 205,
}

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
 * Where every HUD element sits in a frame of `width` x `height` (the design is 9:16).
 * `markerScreenY` = where the camera keeps the moving point, as a share of the frame height.
 */
export function computeHudLayout(size: { width: number; height: number; }, markerScreenY = FLYOVER_MARKER_SCREEN_Y): HudLayout {
  const u = frameUnit(size, DESIGN_WIDTH)
  const scales = isPortrait(size) ? PORTRAIT_SCALES : WIDE_SCALES
  const halfWidth = 150 * u
  const halfSpanDeg = 60
  const tape: Rect = {
    x: MARGIN * u,
    y: scales.y * u,
    width: 62 * u,
    height: scales.height * u 
  }
  const readoutHeight = 32 * u
  const barWidth = 10 * u
  const gridHeight = 50 * u
  // Never wider than on the design, so a landscape frame keeps the three readouts together in the middle.
  const gridWidth = Math.min(size.width, DESIGN_WIDTH * u) - (2 * MARGIN * u)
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
        y: scales.y * u,
        width: barWidth,
        height: scales.height * u,
      },
      unitLabelBaseline: (scales.y - 10) * u,
    },
    marker: {
      centerX: size.width / 2,
      centerY: size.height * markerScreenY,
      half: 24 * u,
      arm: 8 * u,
    },
    readouts: {
      x: (size.width - gridWidth) / 2,
      y: size.height - (20 * u) - gridHeight,
      width: gridWidth,
      height: gridHeight,
    },
  }
}

/** Text of the altitude tape and of the distance figures reaches this far beyond their shapes (design units). */
const TEXT_SIZE = 11
const DISTANCE_TEXT_WIDTH = 70
const ASCENT_TEXT_WIDTH = 70

/** The areas the elements showing at `visibility` cover. */
export function hudAreas(layout: HudLayout, visibility: HudVisibility, hasAltitude: boolean, hasDistance = true): Area[] {
  const { unit: u, compass, altitude, distance, marker, readouts } = layout
  const areas: Area[] = []
  if (visibility.follow > 0) {
    areas.push({
      left: compass.centerX - compass.halfWidth,
      top: compass.labelBaseline - (TEXT_SIZE * u),
      right: compass.centerX + compass.halfWidth,
      bottom: compass.readout.y + compass.readout.height,
    })
  }
  if (visibility.base > 0) {
    if (hasAltitude) {
      areas.push({
        left: altitude.tape.x,
        top: altitude.unitLabelBaseline - (TEXT_SIZE * u),
        // The readout's arrow sticks out to the right.
        right: altitude.tape.x + altitude.tape.width + (10 * u),
        bottom: altitude.tape.y + altitude.tape.height,
      })
    }
    if (hasDistance) {
      areas.push({
        left: distance.bar.x - (DISTANCE_TEXT_WIDTH * u),
        top: distance.unitLabelBaseline - (TEXT_SIZE * u),
        right: distance.bar.x + distance.bar.width,
        bottom: distance.bar.y + distance.bar.height,
      })
    }
    areas.push({
      left: readouts.x,
      top: readouts.y,
      right: readouts.x + readouts.width,
      bottom: readouts.y + readouts.height,
    })
  }
  if (visibility.frame > 0) {
    areas.push({
      left: marker.centerX - marker.half,
      top: marker.centerY - marker.half,
      right: marker.centerX + marker.half + (ASCENT_TEXT_WIDTH * u),
      bottom: marker.centerY + marker.half,
    })
  }
  return areas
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
