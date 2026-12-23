/** The fields of a MapLibre `error` event that are used here. */
export interface MapErrorEvent {
  error?: Error & { status?: number; };
  /** Set when the error comes from a source, e.g. a tile that failed. */
  sourceId?: string;
}

interface ErrorMap {
  on: (type: 'error', listener: (event: MapErrorEvent) => void) => unknown;
}

/**
 * Follows the errors of a map for as long as it lives. A failed tile makes MapLibre fire nothing but `error`: the
 * substitute (the parent tile) is only requested once the camera is applied again, so the failure has to be remembered
 * until then.
 *
 * With a listener MapLibre no longer logs errors itself, so they are logged here, one per source and kind: a tile
 * server that is down fails hundreds of tiles.
 */
export function watchMapErrors(map: ErrorMap, onSourceError?: (sourceId: string) => void) {
  let failed = false
  const logged = new Set<string>()
  map.on('error', ({ error, sourceId }) => {
    // Applying the camera again only helps with tiles; other errors could repeat on every redraw.
    if (sourceId !== undefined) {
      failed = true
      onSourceError?.(sourceId)
    }
    const kind = sourceId === undefined ? error?.message : (error?.status ?? error?.name)
    const key = `${sourceId}|${kind}`
    if (!logged.has(key)) {
      logged.add(key)
      console.error('Flyover map error (further ones of this kind are not logged)', error)
    }
  })
  return {
    /** Whether a source (tile) failed since the last call. */
    takeFailure(): boolean {
      const result = failed
      failed = false
      return result
    },
  }
}
