/** Shape of one heartbeat: [fraction of the beat, height] with height in design units (up = positive). */
const BEAT_SHAPE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.25, 0],
  [0.3125, 7],
  [0.375, 0],
  [0.475, 0],
  [0.525, -7],
  [0.5875, 31],
  [0.65, -27],
  [0.7, 0],
  [0.8, 0],
  [0.8875, 11],
  [0.975, 0],
  [1, 0],
]

export const BEAT_PEAK = 31
export const BEAT_TROUGH = 27

const STEP_MS = 50

/** Height of the trace `phase` beats into the strip (any real number; only the fraction matters). */
export function beatShape(phase: number): number {
  const fraction = phase - Math.floor(phase)
  for (let i = 1; i < BEAT_SHAPE.length; i++) {
    const [x1, y1] = BEAT_SHAPE[i]
    if (fraction <= x1) {
      const [x0, y0] = BEAT_SHAPE[i - 1]
      return x1 === x0 ? y1 : y0 + (((y1 - y0) * (fraction - x0)) / (x1 - x0))
    }
  }
  return 0
}

export interface BeatClock {
  /** Beats elapsed at video time `tMs`, the integral of the heart rate; extrapolates at the current rate outside the video. */
  beatsAt: (tMs: number) => number;
  /** Heart rate (bpm) at video time `tMs`. */
  bpmAt: (tMs: number) => number;
}

/**
 * Turns the heart rate over the video into a phase: each video moment's phase is the sum of all beats before it,
 * so a changing rate stretches the trace smoothly instead of jumping. `bpmAtMs(t)` gives the heart rate at video time t.
 */
export function createBeatClock(durationMs: number, bpmAtMs: (tMs: number) => number): BeatClock {
  const steps = Math.max(1, Math.ceil(durationMs / STEP_MS))
  const bpm = Array.from({ length: steps + 1 }, (_, i) => Math.max(0, bpmAtMs(Math.min(durationMs, i * STEP_MS))))
  const cumulative = [0]
  for (let i = 1; i <= steps; i++) {
    cumulative.push(cumulative[i - 1] + ((((bpm[i - 1] + bpm[i]) / 2) / 60) * (STEP_MS / 1000)))
  }
  const last = steps
  return {
    bpmAt(tMs) {
      const position = Math.min(last, Math.max(0, tMs / STEP_MS))
      const i = Math.min(last - 1, Math.floor(position))
      return last === 0 ? bpm[0] : bpm[i] + ((bpm[i + 1] - bpm[i]) * (position - i))
    },
    beatsAt(tMs) {
      if (tMs <= 0) {
        return (bpm[0] / 60) * (tMs / 1000)
      }
      const endMs = last * STEP_MS
      if (tMs >= endMs) {
        return cumulative[last] + ((bpm[last] / 60) * ((tMs - endMs) / 1000))
      }
      const i = Math.floor(tMs / STEP_MS)
      const rest = tMs - (i * STEP_MS)
      const rate = bpm[i] + (((bpm[i + 1] - bpm[i]) * rest) / (2 * STEP_MS))
      return cumulative[i] + ((rate / 60) * (rest / 1000))
    },
  }
}

export interface TracePoint {
  /** Design-unit distance from the left end of the strip. */
  x: number;
  /** Height in design units, up positive. */
  y: number;
}

/**
 * The strip drawn at video time `tMs`: the strip scrolls left at `speed` units/s, so the point at `x` shows what the
 * heart did `(width - x) / speed` seconds ago; the right end is "now".
 */
export function traceAt(clock: BeatClock, tMs: number, width: number, speed: number, step: number): TracePoint[] {
  const points: TracePoint[] = []
  for (let x = 0; x < width + (step / 2); x += step) {
    const at = Math.min(x, width)
    const ago = ((width - at) / speed) * 1000
    points.push({
      x: at,
      y: beatShape(clock.beatsAt(tMs - ago)) 
    })
  }
  return points
}
