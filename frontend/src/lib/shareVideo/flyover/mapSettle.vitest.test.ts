import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SETTLE_POLL_MS, SETTLE_TILE_FALLBACK_MS, settleMap } from './mapSettle'

/** A map whose tiles arrive when the test says so; like MapLibre, a data event leaves it dirty until a redraw. */
function fakeMap() {
  const listeners = new Set<() => void>()
  const state = {
    tiles: false,
    dirty: false,
    /** Redraws still needed although the tiles are there (style change). */
    busyRedraws: 0,
    /** One tile failed: MapLibre then reports the map as loaded although other tiles are still on their way. */
    sourceErrored: false,
  }
  const map = {
    loaded: () => (state.tiles || state.sourceErrored) && !state.dirty && state.busyRedraws === 0,
    areTilesLoaded: () => state.tiles,
    redraw: vi.fn(() => {
      state.dirty = false
      if (state.tiles && state.busyRedraws > 0) {
        state.busyRedraws--
      }
    }),
    on: (_type: 'data', listener: () => void) => listeners.add(listener),
    off: (_type: 'data', listener: () => void) => listeners.delete(listener),
  }
  function emitTile(last: boolean) {
    state.tiles = last
    state.dirty = true
    listeners.forEach(listener => listener())
  }
  return {
    map,
    state,
    emitTile,
    listeners 
  }
}

describe('settleMap', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns at once for a complete map', async () => {
    const { map, state } = fakeMap()
    state.tiles = true

    await expect(settleMap(map, 5000, new AbortController().signal)).resolves.toBeUndefined()

    expect(map.redraw).not.toHaveBeenCalled()
  })

  it('redraws once when the last tile arrives, not for each tile', async () => {
    const { map, emitTile, listeners } = fakeMap()
    const result = settleMap(map, 5000, new AbortController().signal)

    emitTile(false)
    emitTile(false)
    await vi.advanceTimersByTimeAsync(0)
    expect(map.redraw).not.toHaveBeenCalled()
    emitTile(true)

    await expect(result).resolves.toBeUndefined()
    expect(map.redraw).toHaveBeenCalledTimes(1)
    expect(listeners.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('redraws on the fallback timer when no event arrives', async () => {
    const { map, state } = fakeMap()
    const result = settleMap(map, 5000, new AbortController().signal)

    state.tiles = true
    await vi.advanceTimersByTimeAsync(SETTLE_TILE_FALLBACK_MS)

    await expect(result).resolves.toBeUndefined()
    expect(map.redraw).toHaveBeenCalledTimes(1)
  })

  it('redraws without waiting when only a style change is pending', async () => {
    const { map, state } = fakeMap()
    state.tiles = true
    state.busyRedraws = 1

    await expect(settleMap(map, 5000, new AbortController().signal)).resolves.toBeUndefined()

    expect(map.redraw).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('still waits for the other tiles after one failed', async () => {
    const { map, state, emitTile } = fakeMap()
    state.sourceErrored = true
    let settled = false
    const result = settleMap(map, 5000, new AbortController().signal).then(() => {
      settled = true
    })

    await vi.advanceTimersByTimeAsync(SETTLE_TILE_FALLBACK_MS)
    expect(settled).toBe(false)
    emitTile(true)

    await result
    expect(settled).toBe(true)
  })

  it('does not touch a map that was disposed before', async () => {
    const { map, state } = fakeMap()
    state.tiles = true
    state.busyRedraws = 1

    await settleMap(map, 5000, AbortSignal.abort())

    expect(map.redraw).not.toHaveBeenCalled()
  })

  it('keeps redrawing while the map is busy although its tiles are loaded', async () => {
    const { map, state } = fakeMap()
    state.tiles = true
    state.busyRedraws = 3
    const result = settleMap(map, 5000, new AbortController().signal)

    await vi.advanceTimersByTimeAsync(SETTLE_POLL_MS * 2)

    await expect(result).resolves.toBeUndefined()
    expect(map.redraw).toHaveBeenCalledTimes(3)
  })

  it('gives up at the timeout and cleans up', async () => {
    const { map, listeners } = fakeMap()
    const result = settleMap(map, 1100, new AbortController().signal)

    await vi.advanceTimersByTimeAsync(1100)

    await expect(result).resolves.toBeUndefined()
    expect(listeners.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('ends at once on abort without touching the map again', async () => {
    const { map, listeners } = fakeMap()
    const controller = new AbortController()
    const result = settleMap(map, 5000, controller.signal)

    controller.abort()

    await expect(result).resolves.toBeUndefined()
    expect(map.redraw).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })
})
