import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, phaseProgress } from '../timeline'

/** Length of the elevation → total ascent swap, started when the walk ends. */
export const ASCENT_TRANSITION_MS = 1200
/** The count runs this far past the total before settling back on it. */
/** How far past the total the count runs before it settles back (share of the total). */
export const ASCENT_COUNT_OVERSHOOT = 0.04

/** What each part of the swap looks like at one instant; all progress values are 0..1 unless noted. */
export interface AscentTransitionState {
  /** The elevation readout sliding down and out: `shift` is the share of the row height it has dropped, `alpha` its opacity. */
  elevation: { shift: number; alpha: number; };
  /** The up arrow: `rise` is the share of the row height it still has to climb (negative = past its place), `alpha` its opacity. */
  arrow: { rise: number; alpha: number; };
  /** The new number: `factor` × the total ascent is what to show (0 → 1.04 → 1), `shift` the share of the row it still has to rise. */
  count: { factor: number; alpha: number; shift: number; };
  /** The light bar over the walked part of the profile: `position` is the 0..1 share of the plot it has reached. */
  sweep: { position: number; alpha: number; };
  /** Opacity of the "ascent" label. */
  labelAlpha: number;
}

function easeInCubic(t: number): number {
  return clamp01(t) ** 3
}

/** 0 → 1.04 → 1; ends exactly on 1. */
function countFactor(t: number): number {
  const x = clamp01(t)
  if (x >= 1) {
    return 1
  }
  const split = 0.75
  if (x < split) {
    return (1 + ASCENT_COUNT_OVERSHOOT) * easeOutCubic(x / split)
  }
  return 1 + (ASCENT_COUNT_OVERSHOOT * (1 - easeInOutCubic((x - split) / (1 - split))))
}

/** Local progress (0..1) of the swap at video time `tMs`; 0 until the walk ends at `travelEndMs`. */
export function ascentTransitionProgress(tMs: number, travelEndMs: number, durationMs: number): number {
  const length = Math.max(1, Math.min(ASCENT_TRANSITION_MS, durationMs - travelEndMs))
  return phaseProgress(tMs, travelEndMs, travelEndMs + length)
}

/** Whether the closing swap to the total ascent happens at all. */
export function hasAscentTransition(ascentM: number | undefined): ascentM is number {
  return typeof ascentM === 'number' && Number.isFinite(ascentM) && ascentM > 0
}

/** Parts of the swap at local progress `t` (0 = not started, 1 = done); overlapping, eased pieces. */
export function ascentTransitionState(t: number): AscentTransitionState {
  const p = clamp01(t)
  const countT = phaseProgress(p, 0.3, 0.9)
  const factor = countFactor(countT)
  const sweepFade = Math.min(phaseProgress(p, 0.3, 0.4), 1 - phaseProgress(p, 0.82, 0.95))
  return {
    elevation: {
      shift: easeInCubic(phaseProgress(p, 0, 0.25)),
      alpha: 1 - phaseProgress(p, 0.02, 0.25),
    },
    // Starts once the altitude has nearly dropped out: the arrow lands where that number was.
    arrow: {
      rise: 1 - easeOutBack(phaseProgress(p, 0.2, 0.45), 1.9),
      alpha: phaseProgress(p, 0.2, 0.28),
    },
    count: {
      factor,
      alpha: phaseProgress(p, 0.3, 0.38),
      shift: 1 - easeOutCubic(phaseProgress(p, 0.3, 0.45)),
    },
    sweep: {
      position: Math.min(1, factor),
      alpha: sweepFade,
    },
    labelAlpha: easeOutCubic(phaseProgress(p, 0.3, 0.6)),
  }
}
