import { MAX_SELECTED_STATS } from './statSelection'
import type { ShareStatKey } from './types'

export const MIN_SELECTED_STATS = 1

/** A checked stat can be unchecked unless it is the last one; an unchecked one can be checked below `max`. */
export function canToggleStat(selected: readonly ShareStatKey[], key: ShareStatKey, max: number = MAX_SELECTED_STATS): boolean {
  return selected.includes(key)
    ? selected.length > MIN_SELECTED_STATS
    : selected.length < max
}

/** Toggles `key`, keeping `order` (the display order); an illegal toggle returns the selection unchanged. */
export function toggleStat(
  selected: readonly ShareStatKey[],
  key: ShareStatKey,
  order: readonly ShareStatKey[],
  max: number = MAX_SELECTED_STATS,
): ShareStatKey[] {
  if (!canToggleStat(selected, key, max)) {
    return [...selected]
  }
  const next = selected.includes(key) ? selected.filter(k => k !== key) : [...selected, key]
  return order.filter(k => next.includes(k))
}
