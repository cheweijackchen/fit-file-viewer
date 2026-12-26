import type { OverlaySampler } from './flyoverOverlayKit'
import { type BeatClock, createBeatClock } from './pulseWave'
import type { ShareRenderData } from '../../shareImage/types'

/**
 * Beat clock of the trace: the heart rate it keeps at video time `t` is the one the readout shows at `t`, i.e. the
 * heart rate at the share of the route the camera has flown by then (not a linear share of the travel time).
 */
export function createPulseBeatClock(data: ShareRenderData, sampler: OverlaySampler, durationMs: number): BeatClock {
  return createBeatClock(durationMs, tMs => sampler.sampleAt(sampler.progressAt(tMs), tMs)?.heartRate ?? data.stats.avgHeartRate ?? 0)
}
