import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMapPool } from './flyoverMapPool'

function setup() {
  const created: { dispose: ReturnType<typeof vi.fn>; signal: AbortSignal; resolve: () => void; }[] = []
  const pool = createMapPool<{ dispose: () => void; }, object, string>((_args, signal) => new Promise((resolve) => {
    const handle = { dispose: vi.fn() }
    created.push({
      dispose: handle.dispose,
      signal,
      resolve: () => resolve(handle) 
    })
  }), 500)
  return {
    pool,
    created 
  }
}

describe('createMapPool', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens one map no matter how often the renderers are rebuilt while it loads', () => {
    const { pool, created } = setup()
    const key = {}
    // Every option change = release the old renderer's lease and acquire a new one, before the map is ready.
    let lease = pool.acquire(key, 'a')
    for (let i = 0; i < 30; i++) {
      const next = pool.acquire(key, 'a')
      lease.release()
      lease = next
      vi.advanceTimersByTime(50)
    }
    expect(created).toHaveLength(1)
    expect(created[0].signal.aborted).toBe(false)
  })

  it('shares the ready map with the rebuilt renderer', async () => {
    const { pool, created } = setup()
    const key = {}
    const first = pool.acquire(key, 'a')
    created[0].resolve()
    const handle = await first.promise
    first.release()
    const second = pool.acquire(key, 'a')
    expect(await second.promise).toBe(handle)
    expect(second.handle).toBe(handle)
    vi.advanceTimersByTime(5000)
    expect(handle.dispose).not.toHaveBeenCalled()
  })

  it('disposes a ready map after the grace period once nobody uses it', async () => {
    const { pool, created } = setup()
    const lease = pool.acquire({}, 'a')
    created[0].resolve()
    const handle = await lease.promise
    lease.release()
    lease.release() // releasing twice is harmless
    vi.advanceTimersByTime(499)
    expect(handle.dispose).not.toHaveBeenCalled()
    vi.advanceTimersByTime(2)
    expect(handle.dispose).toHaveBeenCalledTimes(1)
    expect(pool.size).toBe(0)
  })

  it('aborts a map that is still loading when its last user leaves, and disposes it if it finishes anyway', async () => {
    const { pool, created } = setup()
    const lease = pool.acquire({}, 'a')
    const settled = lease.promise.catch((error: unknown) => error)
    lease.release()
    vi.advanceTimersByTime(600)
    expect(created[0].signal.aborted).toBe(true)
    created[0].resolve()
    expect(await settled).toMatchObject({ name: 'AbortError' })
    expect(created[0].dispose).toHaveBeenCalledTimes(1)
  })

  it('keeps separate maps for separate activities and forgets a failed one', async () => {
    const failing = createMapPool<{ dispose: () => void; }, object, string>(() => Promise.reject(new Error('no webgl')))
    const key = {}
    await expect(failing.acquire(key, 'a').promise).rejects.toThrow('no webgl')
    expect(failing.size).toBe(0)

    const { pool, created } = setup()
    pool.acquire({}, 'a')
    pool.acquire({}, 'b')
    expect(created).toHaveLength(2)
  })
})
