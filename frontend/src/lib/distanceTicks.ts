const MAX_TICK_COUNT = 20
const NICE_STEPS = [1, 2, 5, 10]

/** Smallest 1/2/5 × 10^n interval >= `rawInterval`. */
function niceInterval(rawInterval: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(rawInterval))
  const step = NICE_STEPS.find(s => s * magnitude >= rawInterval) ?? 10
  return step * magnitude
}

/**
 * Generate X axis ticks (metres) for the altitude chart.
 * The interval is enlarged (1/2/5 × 10^n) when it would produce more than ~20 ticks.
 * @param totalDistance (m)
 * @param interval preferred interval (m), default 1000
 */
export function getDistanceTicks(totalDistance: number, interval = 1000): number[] {
  if (!Number.isFinite(totalDistance) || totalDistance < 0 || !(interval > 0)) {
    return []
  }
  const step = totalDistance / interval > MAX_TICK_COUNT
    ? niceInterval(totalDistance / MAX_TICK_COUNT)
    : interval
  const ticks: number[] = []
  for (let i = 0; i <= totalDistance; i += step) {
    ticks.push(i)
  }
  return ticks
}
