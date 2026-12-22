/** How often the map is redrawn while its tiles are there but it still reports unfinished work. */
export const SETTLE_POLL_MS = 40
/** While tiles are loading, redraw this often anyway: not everything that unblocks them fires a data event. */
export const SETTLE_TILE_FALLBACK_MS = 250

/** The part of a MapLibre map the wait needs. */
export interface SettleMap {
  loaded: () => boolean;
  areTilesLoaded: () => boolean;
  redraw: () => unknown;
  on: (type: 'data', listener: () => void) => unknown;
  off: (type: 'data', listener: () => void) => unknown;
}

/** Resolves after `timeoutMs`, on abort, or (with `untilTilesLoaded`) as soon as the last tile has arrived. */
function waitForWake(map: SettleMap, untilTilesLoaded: boolean, timeoutMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      if (untilTilesLoaded) {
        map.off('data', handleData)
      }
      resolve()
    }
    const handleData = () => {
      if (map.areTilesLoaded()) {
        finish()
      }
    }
    const timer = setTimeout(finish, timeoutMs)
    signal.addEventListener('abort', finish)
    if (untilTilesLoaded) {
      map.on('data', handleData)
    }
  })
}

/**
 * Redraws until all tiles and terrain are loaded, `timeoutMs` passed or `signal` aborted (the map was disposed).
 * A redraw is expensive, so while tiles are loading it waits for the last one instead of redrawing for each. Uses
 * timers and data events only (no requestAnimationFrame), so it also runs in a background tab.
 *
 * A style change (every frame has one) leaves the map dirty until one more redraw even when all tiles are there, so
 * that first redraw happens right away instead of after a poll interval.
 */
export async function settleMap(map: SettleMap, timeoutMs: number, signal: AbortSignal): Promise<void> {
  const deadline = performance.now() + timeoutMs
  if (!signal.aborted && !map.loaded() && map.areTilesLoaded()) {
    map.redraw()
  }
  // Checked in this order: an aborted map has been removed and must not be asked anything.
  while (!signal.aborted && !(map.loaded() && map.areTilesLoaded()) && performance.now() < deadline) {
    const loadingTiles = !map.areTilesLoaded()
    const interval = loadingTiles ? SETTLE_TILE_FALLBACK_MS : SETTLE_POLL_MS
    await waitForWake(map, loadingTiles, Math.min(interval, deadline - performance.now()), signal)
    if (!signal.aborted) {
      map.redraw()
    }
  }
}
