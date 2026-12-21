/**
 * Shares one WebGL map between renderers built for the same activity.
 *
 * Every option change rebuilds the renderers; if each rebuild opened its own map, slow-loading maps would pile
 * up (a new WebGL context per change, up to the browser's limit, after which contexts are lost and the preview
 * goes blank or breaks up). A map is released shortly after its last user is gone, so a rebuild reuses it.
 */
export interface PooledMap {
  dispose: () => void;
}

export interface MapLease<H> {
  /** Resolves with the shared map; rejects with an AbortError when it was released before it finished loading. */
  promise: Promise<H>;
  /** The map once it is ready, else null. */
  readonly handle: H | null;
  release: () => void;
}

interface Entry<H> {
  refs: number;
  handle: H | null;
  promise: Promise<H>;
  abort: AbortController;
  timer: ReturnType<typeof setTimeout> | null;
}

export const DEFAULT_RELEASE_GRACE_MS = 500

export function createMapPool<H extends PooledMap, K extends object, A>(
  create: (args: A, signal: AbortSignal) => Promise<H>,
  graceMs = DEFAULT_RELEASE_GRACE_MS,
) {
  const entries = new Map<K, Entry<H>>()

  function destroy(key: K, entry: Entry<H>) {
    if (entries.get(key) === entry) {
      entries.delete(key)
    }
    entry.abort.abort()
    entry.handle?.dispose()
    entry.handle = null
  }

  function open(key: K, args: A): Entry<H> {
    const abort = new AbortController()
    const entry: Entry<H> = {
      refs: 0,
      handle: null,
      abort,
      timer: null,
      promise: undefined as unknown as Promise<H>,
    }
    entry.promise = create(args, abort.signal).then((handle) => {
      if (abort.signal.aborted) {
        handle.dispose()
        throw new DOMException('Map released before it was ready', 'AbortError')
      }
      entry.handle = handle
      return handle
    })
    // A failed creation must not stay in the pool, or every retry would fail the same way.
    entry.promise.catch(() => {
      if (entries.get(key) === entry) {
        entries.delete(key)
      }
    })
    entries.set(key, entry)
    return entry
  }

  return {
    acquire(key: K, args: A): MapLease<H> {
      const entry = entries.get(key) ?? open(key, args)
      if (entry.timer) {
        clearTimeout(entry.timer)
        entry.timer = null
      }
      entry.refs++
      let released = false
      return {
        promise: entry.promise,
        get handle() {
          return entry.handle
        },
        release() {
          if (released) {
            return
          }
          released = true
          entry.refs--
          if (entry.refs === 0) {
            entry.timer = setTimeout(() => {
              if (entry.refs === 0) {
                destroy(key, entry)
              }
            }, graceMs)
          }
        },
      }
    },
    /** Number of maps currently open or loading (for tests). */
    get size() {
      return entries.size
    },
  }
}
