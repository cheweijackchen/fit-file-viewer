import type { StatItem } from '../../shareImage/statItems'
import type { StatReservation } from '../liveStats'

/** Reservation for a stat that only ever shows `item`. */
export function toReservation(item: StatItem): StatReservation {
  return {
    value: item.value,
    unit: item.unit ?? '',
    label: item.label 
  }
}

/** `reserved` → `final` as `blend` goes 0 → 1; exactly `final` from 1 on (no rounding drift). */
export function blendWidth(reserved: number, final: number, blend: number): number {
  return blend >= 1 ? final : reserved + ((final - reserved) * Math.max(0, blend))
}
