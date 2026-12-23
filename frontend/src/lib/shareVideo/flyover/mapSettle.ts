/** How often the map is redrawn while its tiles are there but it still reports unfinished work. */
export const SETTLE_POLL_MS = 40
/** While tiles are loading, redraw this often anyway: not everything that unblocks them fires a data event. */
export const SETTLE_TILE_FALLBACK_MS = 250

/** The part of a MapLibre map the wait needs. */
export interface SettleMap {
  loaded: () => boolean;
  areTilesLoaded: () => boolean;
  redraw: () => unknown;
  on: (type: 'data' | 'error', listener: () => void) => unknown;
  off: (type: 'data' | 'error', listener: () => void) => unknown;
}

/** Resolves after `timeoutMs`, on abort, or (with `untilTilesLoaded`) as soon as the last tile has arrived. */
function waitForWake(map: SettleMap, untilTilesLoaded: boolean, timeoutMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      if (untilTilesLoaded) {
        map.off('data', handleTile)
        map.off('error', handleTile)
      }
      resolve()
    }
    // A tile that failed only fires `error`.
    const handleTile = () => {
      if (map.areTilesLoaded()) {
        finish()
      }
    }
    const timer = setTimeout(finish, timeoutMs)
    signal.addEventListener('abort', finish)
    if (untilTilesLoaded) {
      map.on('data', handleTile)
      map.on('error', handleTile)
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
 *
 * A tile that fails does not make MapLibre request a substitute: that happens when the camera is applied again. So a
 * map that looks complete is only done once `reapplyAfterFailure` has nothing to do. It applies the camera and returns
 * true when a tile failed since the camera was last applied. Failed tiles are not requested again, so this ends.
 */
export async function settleMap(map: SettleMap, timeoutMs: number, signal: AbortSignal, reapplyAfterFailure: () => boolean = () => false): Promise<void> {
  const deadline = performance.now() + timeoutMs
  if (!signal.aborted && !map.loaded() && map.areTilesLoaded()) {
    map.redraw()
  }
  // Checked in this order: an aborted map has been removed and must not be asked anything.
  while (!signal.aborted) {
    const complete = map.loaded() && map.areTilesLoaded()
    if (performance.now() >= deadline || (complete && !reapplyAfterFailure())) {
      return
    }
    if (!complete) {
      const loadingTiles = !map.areTilesLoaded()
      const interval = loadingTiles ? SETTLE_TILE_FALLBACK_MS : SETTLE_POLL_MS
      await waitForWake(map, loadingTiles, Math.min(interval, deadline - performance.now()), signal)
    }
    if (!signal.aborted) {
      map.redraw()
    }
  }
}
