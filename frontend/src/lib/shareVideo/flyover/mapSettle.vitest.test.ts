import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SETTLE_POLL_MS, SETTLE_TILE_FALLBACK_MS, settleMap } from './mapSettle'

/** A map whose tiles arrive when the test says so; like MapLibre, a data event leaves it dirty until a redraw. */
function fakeMap() {
  const listeners = new Set<() => void>()
  const errorListeners = new Set<() => void>()
  const of = (type: 'data' | 'error') => type === 'data' ? listeners : errorListeners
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
    on: (type: 'data' | 'error', listener: () => void) => of(type).add(listener),
    off: (type: 'data' | 'error', listener: () => void) => of(type).delete(listener),
  }
  function emitTile(last: boolean) {
    state.tiles = last
    state.dirty = true
    listeners.forEach(listener => listener())
  }
  /** A tile fails: MapLibre fires only `error`, so nothing becomes dirty and no substitute is requested. */
  function failTile(last: boolean) {
    state.tiles = last
    state.sourceErrored = true
    errorListeners.forEach(listener => listener())
  }
  return {
    map,
    state,
    emitTile,
    failTile,
    listeners,
    errorListeners,
  }
}

/** Like the flyover map: after a failure, re-applying the camera makes the source ask for a substitute tile. */
function substituteOnReapply(fake: ReturnType<typeof fakeMap>) {
  let failed = false
  fake.map.on('error', () => {
    failed = true
  })
  return vi.fn(() => {
    if (!failed) {
      return false
    }
    failed = false
    fake.state.tiles = false
    fake.state.dirty = true
    return true
  })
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

  it('waits for the substitute of a tile that failed last', async () => {
    const fake = fakeMap()
    const reapply = substituteOnReapply(fake)
    let settled = false
    const result = settleMap(fake.map, 5000, new AbortController().signal, reapply).then(() => {
      settled = true
    })

    fake.failTile(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(settled).toBe(false)
    expect(fake.map.areTilesLoaded()).toBe(false)
    fake.emitTile(true)

    await result
    expect(fake.listeners.size).toBe(0)
    expect(fake.errorListeners.size).toBe(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('goes on to the next substitute when the first one fails too', async () => {
    const fake = fakeMap()
    const reapply = substituteOnReapply(fake)
    let settled = false
    const result = settleMap(fake.map, 5000, new AbortController().signal, reapply).then(() => {
      settled = true
    })

    fake.failTile(true)
    await vi.advanceTimersByTimeAsync(0)
    fake.failTile(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(settled).toBe(false)
    expect(fake.map.areTilesLoaded()).toBe(false)
    fake.emitTile(true)

    await result
    expect(settled).toBe(true)
  })

  it('handles a failure that happened before the wait started', async () => {
    const fake = fakeMap()
    const reapply = substituteOnReapply(fake)
    fake.failTile(true)
    let settled = false
    const result = settleMap(fake.map, 5000, new AbortController().signal, reapply).then(() => {
      settled = true
    })

    await vi.advanceTimersByTimeAsync(0)
    expect(settled).toBe(false)
    fake.emitTile(true)

    await result
    expect(settled).toBe(true)
  })

  it('stops at the timeout when the substitutes keep failing', async () => {
    const fake = fakeMap()
    const reapply = substituteOnReapply(fake)
    const result = settleMap(fake.map, 1000, new AbortController().signal, reapply)

    for (let i = 0; i < 20; i++) {
      fake.failTile(true)
      await vi.advanceTimersByTimeAsync(100)
    }

    await result
    expect(reapply.mock.calls.length).toBeLessThanOrEqual(11)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not re-apply the camera of a disposed map', async () => {
    const fake = fakeMap()
    const reapply = substituteOnReapply(fake)
    const controller = new AbortController()
    const result = settleMap(fake.map, 5000, controller.signal, reapply)

    controller.abort()

    await result
    expect(reapply).not.toHaveBeenCalled()
  })
})
