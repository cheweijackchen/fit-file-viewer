import { calculateDistance } from '@/lib/geoUtils'

/** What the clock needs from one FIT record. */
export interface ClockRecord {
  timeMs: number | null;
  distanceKm: number | null;
  lat: number | null;
  lng: number | null;
}

export interface PauseInterval {
  startMs: number;
  endMs: number;
}

/** Without timer events: a gap longer than this with (almost) no movement is a pause. */
export const PAUSE_GAP_SEC = 30
export const PAUSE_MAX_MOVE_KM = 0.005
export const HEART_RATE_WINDOW_SEC = 10

const STOP_EVENT_TYPES: ReadonlySet<string> = new Set(['stop', 'stop_all', 'stop_disable', 'stop_disable_all'])

/**
 * Pause intervals (timer stop → next timer start) from FIT events; an unclosed stop lasts until `endMs`.
 * Null when the file has no timer events at all, so the caller can tell "no events" from "never paused".
 */
export function pausesFromEvents(
  events: readonly { event?: string; event_type?: string; timeMs: number | null; }[],
  endMs: number,
): PauseInterval[] | null {
  const timerEvents = events
    .filter(e => e.event === 'timer' && e.timeMs !== null)
    .sort((a, b) => (a.timeMs as number) - (b.timeMs as number))
  if (timerEvents.length === 0) {
    return null
  }
  const pauses: PauseInterval[] = []
  let stoppedAt: number | null = null
  for (const e of timerEvents) {
    const time = e.timeMs as number
    if (e.event_type !== undefined && STOP_EVENT_TYPES.has(e.event_type)) {
      stoppedAt ??= time
    } else if (e.event_type === 'start' && stoppedAt !== null) {
      pauses.push({
        startMs: stoppedAt,
        endMs: time 
      })
      stoppedAt = null
    }
  }
  if (stoppedAt !== null && endMs > stoppedAt) {
    pauses.push({
      startMs: stoppedAt,
      endMs 
    })
  }
  return pauses
}

function movedKm(a: ClockRecord, b: ClockRecord): number | null {
  if (a.distanceKm !== null && b.distanceKm !== null) {
    return Math.abs(b.distanceKm - a.distanceKm)
  }
  if (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null) {
    return calculateDistance(a.lat, a.lng, b.lat, b.lng)
  }
  return null
}

function overlapMs(startMs: number, endMs: number, pauses: readonly PauseInterval[]): number {
  return pauses.reduce(
    (sum, p) => sum + Math.max(0, Math.min(endMs, p.endMs) - Math.max(startMs, p.startMs)),
    0,
  )
}

/**
 * Timer seconds (wall clock minus paused time) per record; null before the first timestamp.
 * Pauses come from timer events whenever the file has any (`pauses` not null), else from gaps
 * > PAUSE_GAP_SEC with almost no movement. A rest the device's timer kept running still counts.
 * Time is measured from the latest timestamp so far, so a timestamp jumping backwards adds nothing twice.
 */
export function buildTimerClock(
  records: readonly ClockRecord[],
  pauses: readonly PauseInterval[] | null,
): (number | null)[] {
  let clock: number | null = null
  let prev: ClockRecord | null = null
  let latestMs = -Infinity
  return records.map((record) => {
    if (record.timeMs === null) {
      return clock
    }
    if (prev === null || clock === null) {
      clock = 0
    } else {
      const wallMs = Math.max(0, record.timeMs - latestMs)
      let pausedMs = 0
      if (pauses !== null) {
        pausedMs = wallMs > 0 ? overlapMs(latestMs, record.timeMs, pauses) : 0
      } else if (wallMs / 1000 > PAUSE_GAP_SEC) {
        const moved = movedKm(prev, record)
        pausedMs = moved !== null && moved < PAUSE_MAX_MOVE_KM ? wallMs : 0
      }
      clock += (wallMs - pausedMs) / 1000
    }
    prev = record
    latestMs = Math.max(latestMs, record.timeMs)
    return clock
  })
}

/**
 * Mean heart rate of the last `windowSec` timer seconds at every record. A window without a valid
 * value keeps the last valid mean; null only before any heart rate was ever seen.
 */
export function buildRecentHeartRate(
  clock: readonly (number | null)[],
  heartRates: readonly (number | null)[],
  windowSec = HEART_RATE_WINDOW_SEC,
): (number | null)[] {
  let start = 0
  let sum = 0
  let count = 0
  let last: number | null = null
  const valid = (i: number) => heartRates[i] !== null && (heartRates[i] as number) > 0
  return heartRates.map((_, i) => {
    if (valid(i)) {
      sum += heartRates[i] as number
      count++
    }
    const now = clock[i]
    if (now !== null) {
      while (start < i && ((clock[start] ?? -Infinity) <= now - windowSec)) {
        if (valid(start)) {
          sum -= heartRates[start] as number
          count--
        }
        start++
      }
    }
    if (count > 0) {
      last = sum / count
    }
    return last
  })
}
