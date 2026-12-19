export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - ((((-2 * x) + 2) ** 3) / 2)
}

export function easeOutCubic(t: number): number {
  return 1 - ((1 - clamp01(t)) ** 3)
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const x = clamp01(t)
  const c3 = overshoot + 1
  return 1 + (c3 * ((x - 1) ** 3)) + (overshoot * ((x - 1) ** 2))
}

/** 0 before `startMs`, 1 after `endMs`, linear in between. */
export function phaseProgress(tMs: number, startMs: number, endMs: number): number {
  if (endMs <= startMs) {
    return tMs >= endMs ? 1 : 0
  }
  return clamp01((tMs - startMs) / (endMs - startMs))
}

/** Scale curve 1 → peak → 1 (half-sine), for a "pop" over progress 0..1. */
export function popScale(progress: number, peak = 1.12): number {
  return 1 + ((peak - 1) * Math.sin(Math.PI * clamp01(progress)))
}
